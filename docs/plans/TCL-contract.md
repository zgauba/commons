# TCL: browser test cleanups (contract)
Status: agreed 2026-12-22 (Zeeshan, in session: "Do the test cleanups"). These are the three items TRIM left out of its scope (session close
2026-12-22, `docs/plans/test-trim-findings.md`): fixed sleeps, tests that write screenshots into tracked `docs/qa`
folders, and tests that need no browser but ran on both browsers.

Scope: `tests/e2e/specs/`, `tests/e2e/playwright.config.js` (one line, row 4) and `docs/`. No app file, no Help page, nothing in `.github/`. The config is a gate file, so this PR needs Zeeshan's typed "merge".

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | No spec waits a fixed time: `waitForTimeout` appears nowhere in `tests/e2e/specs/` | `grep -rc waitForTimeout tests/e2e/specs` sums to 0 (was 28 in 12 files) || Pass: 0 (2026-12-22) |
| 2 | Each replaced wait still catches the bug it guards: for each of the three new kinds of wait (sentinel round trip, all requests answered, fake clock) plus the shrink and held-save cases, break the app line, a named test goes red on Chromium, restore the line | Mutation table below (6 mutations, 6 red) || Pass: 6 of 6 red |
| 3 | A normal test run leaves the working tree clean: no spec writes into `docs/qa` unless `SHOT_DIR` is set | The 24 changed specs run on Chromium, then `git status --porcelain` shows only this change's own files; `grep` finds no unguarded `screenshot({ path` under `docs/qa` || Pass: 790 passed; only this change's files in `git status`; no unguarded writes |
| 4 | Every test with no page runs once, on Chromium only, and still runs there, including: strings-parity (all 8); hdr-lockup:23, :37; section-names:18; button-case; hlp-help:63, :73, :249 (findings :243), :587 (findings :576); sw.spec.js; test-server; app-manifest's three request-only tests (findings area 1 #12, area 2 #8) | `--list --project=webkit` 1,650 → 1,617 (33 fewer); `--list --project=mobile` 1,650; `--grep @nobrowser --project=mobile`: 33 passed; `grep -c @nobrowser` per file | Pass: 1,617 / 1,650; 33 passed |
| 5 | The whole suite is green on Chromium and WebKit in CI, and the 13 specs where sleeps were replaced pass 3 times in a row locally on Chromium | CI run on the PR; local `--repeat-each=3` result || Local Pass: `--repeat-each=3`, 1,758 passed, 0 flaky (4.6 min); CI: see PR |
| 6 | Help pages | none: tests only, no screen or wording changes | n/a |

## What replaced the sleeps (`tests/e2e/specs/settle.js`)

- **`settle(page)`**: a sentinel call `rpc("__settle")` goes through the app's own `rpc()`. supabase-js queues every
  call behind the same auth step, in order, so a call that a click already started reaches `fetch()` first. Then it
  waits until every `fetch` the page started has its body (a tracker that `stubBackend` installs on every page), then
  one macrotask turn so the app's `.then()` chains have run. The stub answers `__settle` itself and never records it.
  `{ network: false }` skips the body wait, for pages that hold a request open on purpose.
- **`mapIdle(page)`**: two animation frames, then `moveend` while Leaflet is panning or zooming.
- **Fake clock** (`page.clock.install()` + `runFor`, as `courts.spec.js` already did) where the test is about time
  passing: the event-day refresh window and refresh-while-form-open, and Leaflet's 250 ms timer.
- One-offs: `shell` waits for the first update check to see the old version (HEAD count); `pets` photo waits on the
  stale shrink's own promise; `event-day` "late reply" waits for that response, then `settle` without the body wait.

| Spec:line (at main `c015d27`) | Was | Now |
|---|---|---|
| event-day:41, :105; organizer-acts:154, :167; cats:881; account:379; events:313; courts:301, :348; pets:530, :549, :586; admin-courtday:307, :375 | 200–400 ms | `settle(page)` |
| admin-courts:513; organizer-acts:257; events:1010 | 300 ms | `settle(page, { network: false })` (a request is held on purpose) |
| event-day:89, :276 | 1,200 / 1,000 ms | fake clock `runFor`, then `settle` |
| event-day:186 | 500 ms | fake clock `runFor(200)` (the 120 ms delayed fit), then `mapIdle` |
| event-day:222 | 400 ms | wait for the released `jc_event_get` response, then `settle(page, { network: false })` |
| events:616 | 500 ms | fake clock `runFor(500)`, then `settle` (any page error is reported before it returns) |
| courts:456 | 100 ms after `runFor` | `settle` |
| looks-pins:355 | 400 ms | `mapIdle` |
| home:350 | 300 ms | the map centre reaches the phone's location, then `settle` |
| pets:886 | 300 ms | the paw shows (the second failure handled), then `settle`, then the sign count |
| pets:986 | 300 ms | the stale shrink's own promise, then one turn |
| shell:324 | 800 ms | the first update check has seen the old version |

## Mutation proofs (row 2), Chromium, 2026-12-22

| # | Kind | App line broken | Test | Result |
|---|---|---|---|---|
| M1 | sentinel ("sends nothing") | `events.js` wireLive: drop `if (aria-pressed) return` | event-day "Out of Treats: one call…" | red: 2 `jc_entry_live_set` calls, expected 1 |
| M2 | all requests answered (late answer) | `admin/courts.js` day read: drop `seq !== cdSeq` | admin-courtday "a slow day that lands after a newer one is dropped" | red: the 11th's booked slot shown on the 12th |
| M3 | fake clock (window) | `events.js` refreshDue: drop `eventDay(...)` | event-day "outside the event-day window…" | red: 2 `jc_event_get`, expected 1 |
| M4 | fake clock (form open) | `events.js` refreshDue: drop `!editing` | event-day "refresh never touches an open sign-up form…" | red: 2 `jc_event_get`, expected 1 |
| M5 | shrink promise | `pets.js` photo pick: drop the stale-shrink check | pets "R5c review: Save waits while a photo is still being prepared… the last pick wins" | red: `#ptPhotoNew` count 1, expected 0 |
| M6 | sentinel with a held request | `admin/courts.js` save: drop `if (ctEd.saving) return` | admin-courts "publish state review L3/L4: leaving mid-save still publishes; a redraw can't send a second save" | red: 2 saves, expected 1 |

Each line was restored with `git checkout` after its run; `git diff -- commons/` is empty.

## Not done, and why

- Decided (Claude): row 4 uses a `@nobrowser` tag and `grepInvert` on the WebKit project in `playwright.config.js`,
  not `test.skip(browserName)`: CI rule R9 refuses any added `.skip` (first CI run on #174). It was briefly a separate PR
  (#175, closed) and is folded back here so this PR proves all three cleanups. A first tagging pass missed five tests
  whose titles contain the word "page" (hdr-lockup :23, :37; hlp-help :63, :249; app-manifest :92); all are tagged now.
- Re-agreed 2026-12-22 (self): #4: the Check keeps "every test with no page" and also names every case from the findings
  (area 1 #12, area 2 #8) plus strings-parity's 8 (one, :123, was missed until evaluator round 3), and the Proof counts them (`--list` per project, `--grep @nobrowser` run) instead of "shown skipped". It drops only the
  "(existing `strings-parity` pattern)" clause, which named how: that pattern is a runtime `.skip`, and CI rule R9
  refuses an added `.skip`. The outcome is the same: each test runs once, on Chromium, and still runs there.
- Row 3 fix (round 2): `ntb2.spec.js`, `ntb-x.js` and `hlp-help.spec.js:489` still wrote into `docs/qa` behind their own
  switches (`NTB_SHOTS`, `CRUMBS_SHOTS`); they now write only under `SHOT_DIR`, like the rest.
