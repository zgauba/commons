# AHS review — 2026-12-17
Scope: "Add to Home Screen first" as step 1 of notifications. The branch adds:
- the install page `/help/install/` (EN + AR);
- the shared `assets/install.js`;
- an EXTRACT of the first Turn On and the module → kinds table into `assets/push.js`, plus `jcPushStatus()`;
- iPhone steps and recommended install steps in My Home → Account → Notifications;
- the optional "Stay in the loop" step at sign-up;
- the For You "Turn on notifications" card (inside the AHS block of `landing.js`);
- strings in `strings/ahs.js`.

Tier 2 (screen logic: no schema, RPC, auth or PII change). Contract: `docs/plans/AHS-contract.md` (intent check PASS 2eaf4003). Shared changes for integration: `docs/plans/AHS-shared-changes.md` (L1 `landing.js` fold-in, R1 ROADMAP status).

## code-reviewer (three rounds)
| Round / head | Finding | Severity | Disposition |
|---|---|---|---|
| 1 / 4da15e7 | Critical / High | none | — |
| 1 | M1: the For You tests could assert "card absent" before the status read settled | Medium | Fixed in b2c783f: `#foryou[data-ahs-read]` is set once the read settles; the specs and HV2c wait on it |
| 1 | M2: no community config → the sign-up step could draw with no kinds | Medium | Fixed: `loopOrNext` skips straight to the home claim |
| 1 | M3: `loopOrNext` had no `.catch` (a failed read would strand the person) | Medium | Fixed: `.catch` → the home claim |
| 1 | L1: HV2c dropped `jc_push_status` from the read set without counting it | Low | Fixed: exactly one `jc_push_status` asserted |
| 1 | L2: `justJoined` stayed set after a failed join | Low | Fixed: reset in the `doJoin` catch |
| 1 | L3: the loop step did not redraw when Chrome's install offer arrived | Low | Fixed: `jcInstallOnChange` registered once |
| 1 | L4: a comment on why the wrapper slices to 4 | Low | Fixed (comment) |
| 1 | L5: `beforeinstallprompt` is suppressed on pages that load `install.js` | Low | Accepted: suppressing it is what lets the in-page Install button exist; the ⋮ / ☰ menu steps always show beside it |
| 2 / b2c783f | Plan conformance: 3 duplicate rows (the status read ×3, `jcInstallBold` vs home.js `bold`, `.ahsok`/`.ahswarn` vs `.status.ok`/`.warn`) | Low ×3 | Fixed in 90b81b9: `jcPushStatus()` in `push.js` used by all three callers; `var bold = jcInstallBold`; `.status` line moved from `home/home.css` into the AHS block of `app.css` (rule recorded in `docs/design.md`) |
| 3 / 90b81b9 | All three resolved. The shared `.status` now applies on pages without their own copy (`where.js` users) | Low | Accepted: same look as My Home, recorded in `design.md`; Events and Pets keep their own copies |

## Plan conformance
Every row is FOLLOWED after round 3: Prior Art (13 rows), Screens to match (4 rows), Done when (8 rows). The reviewer's full table is in its round-2 report. The one DEPART is in the plan: install steps live in a new `strings/ahs.js` and `install.js`, and the R3 details are untouched. The contract check found Check cells byte-identical to 6368d26. Only Pass/Fail cells and an "Agreed:" line changed.

| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| Device / push state | REUSE | FOLLOWED | `install.js` uses `jcPushIos`, `jcStandalone`; loop + card use `jcPushState` |
| This device's status read | REUSE | FOLLOWED (after 90b81b9) | `push.js` `jcPushStatus()`; `home.js` `pushLoad`, `landing.js` `ahsRead`, `account.js` `loopOrNext` |
| First Turn On + kinds table | EXTRACT to `push.js` | FOLLOWED | `jcPushTurnOnFirst`, `JC_PUSH_MODULES`, `jcPushGroups`, `jcPushKindList`; `home.js` aliases |
| Install steps text | DEPART (agreed in plan) | FOLLOWED | `strings/ahs.js`, `install.js`; `inst_*` untouched |
| For You card | REUSE `fyCardHtml` / `.fy.todo` | FOLLOWED | `landing.js` AHS block |
| Page frame, phone pills, step list, sign-up view, `#hash` scroll | REUSE | FOLLOWED | `help/install/index.html`, `page.js`, `ol.helplist`, `VIEWS.loop`, `home.js` `#notifications` |
| `beforeinstallprompt` | NEW | FOLLOWED | `install.js` |
| Screens to match (4) | MATCH | FOLLOWED | `docs/qa/ahs/*.png` |
| Done when 1–8 | as written | FOLLOWED | specs + diff below |

## Tests
- Local, Chromium mobile, own runs:
  - AHS specs + the 12 row-7 specs + section-names: 326 passed (on 90b81b9).
  - AHS specs after the evaluator's round-1 fixes: 38 passed (on c1e6308).
  - Evaluator's own run: 304 passed.
- Static: design-guard OK, repo-rules OK (R1–R9), `node --check` on every changed file, strings parity 42 EN / 42 AR.
- `tests/ci/affected-specs.test.mjs` 4/5. It fails the same way on `origin/main`, so this branch did not cause it.
- Lane-rule diff: 0 removed lines in protected files, after merging `origin/main` (#95).
- Screenshots looked at (`docs/qa/ahs/`):
  - install page vs Account sign-in (EN, AR);
  - loop vs Account (EN, AR);
  - card vs Marketplace to-do (EN, AR);
  - Notifications iPhone vs main;
  - Android Notifications + sign-up.

  The install page first showed an unstyled footer and a Back button touching the panel. Fixed by loading `tabbar.css` and `main.jcpage`.

## CI round 1 (head 2f29406)
- e2e (Chromium) green.
- e2e-webkit shard 2 failed: `cats.spec.js:1965` "IM-4 Activity…", `expect(errors).toEqual([])` got "Failed to load resource: 404".
- Root cause, from a response listener: the signed-in hub's new For You status read (`jc_push_status`) had no default stub, so it answered 404 NO_STUB, and WebKit logs that as a console error. Reproduced 8/8 on WebKit on this branch; 3/3 green on `origin/main`.
- Fix: a default `jc_push_status` answer (no push key → no card) in the AHS block of `stub.js`, as a wrapper. The fold-in is recorded as L2 in `AHS-shared-changes.md`.
- After the fix:
  - that test 3/3 on WebKit;
  - WebKit `cats.spec` + AHS + home-v2: 176 passed;
  - Chromium AHS + affected specs: 327 passed.

## Evaluator
Round 1 (interim), HEAD 90b81b9, contract 1b8d4f9c: PASS 3 · FAIL 3 · CI-LATER 2 → NOT READY.

| # | Verdict | Fix |
|---|---|---|
| 1 | PASS | |
| 2 | FAIL: the spec did not check every named tap word in EN and AR | effbc5d: `NAMED` table, every phone, EN and AR |
| 3 | PASS | |
| 4 | FAIL: no-push case never checked Later; no reload right after sign-up | effbc5d: `#loopLater` asserted; new "a reload right after sign-up never shows the step again" |
| 5 | PASS | |
| 6 | CI-LATER | |
| 7 | CI-LATER | |
| 8 | FAIL: the proof diff showed ROADMAP lines that main #95 added after the branch point | e793276: merged `origin/main`; the diff now shows 0 removed lines. R1 in shared-changes no longer re-adds the illustrations follow-up |

Round 2 (final), HEAD ef68bc9, contract 55b44fb2: PASS 7 · FAIL 1 → NOT READY.
- Row 8 FAIL: main moved (#96 R8F, #97 H26), so the two-dot proof diff showed their lines as removals.
- Fix: 601557e merged `origin/main`. Locally, Chromium AHS + affected 327 passed and WebKit cats + AHS + home-v2 176 passed. CI on 601557e all green.

Round 3 (final), HEAD 601557e, contract 55b44fb2: PASS 7 · FAIL 1 → NOT READY. This is the 3-round cap, so it goes back to Zeeshan.

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | PASS | install-page tests 1–8 green; no Supabase request |
| 2 | PASS | `NAMED` words per phone, EN + AR; no img / empty src |
| 3 | PASS | 6 Notifications tests; push.spec 39/39 |
| 4 | FAIL | `account.js` `loopOrNext()` also skips the step when the `jc_push_status` or `jc_config_get` read fails (the `.catch` / missing-cfg skips added for review M2/M3). The Check allows only "already on" and "no push key". A probe with status 500 → home claim, no `#loop` |
| 5 | PASS | ahs-foryou 11/11 |
| 6 | PASS | evaluator's own EN/AR pictures; button-case; CI design-guard on 601557e |
| 7 | PASS | 12 specs green; CI e2e + e2e-webkit all shards on 601557e |
| 8 | PASS | 0 removed lines; three hunks inside the AHS markers |

Open for Zeeshan (row 4), two options:
- (a) Fix the code: on a failed status or config read, the step still shows (why line, this browser's install steps, Later), then one more evaluator round.
- (b) Re-agree row 4 to allow the skip on a failed read. That is a weaker row, so it is his call.

Builder's recommendation: (a). Code-review M2/M3 asked for "never strand the person"; showing the step with Later meets that too.

Not a row: the evaluator noted that `tests/e2e/shots/shot.spec.js` has its own RPC allow-list without `jc_push_status`, so `/shot` or app-check "hub / member" may report a missing stub on this branch. Inferred, not run.

## Row 4 fix (option a, coordinator 2026-12-17; evaluator round 4 authorised for this fix only)
- `account.js` `loopOrNext()` now skips the step only in the contract's two cases: a status read with no `public_key`, or this device already on.
- A failed status or config read sets `loop.unknown`. The step still shows the why line, this browser's install steps, the link and Later, with no Turn On (no key to turn on with). M2 is kept: no config means no Turn On. M3 is kept: a draw error still goes to the home claim, never "Working…".
- New specs in `ahs-signup.spec.js`: "the status read fails (500)" and "the config read fails (500)" (step shows, no `#loopOn`, Later → home claim). Both fail on the previous `account.js` (checked by swapping the file back) and pass on the fix.
- `/shot` allow-list: `jc_push_status` added to `tests/e2e/shots/shot.spec.js` (the stub's AHS default answers it). `/shot` hub and `home/?tab=account` as member both pass.
- Local: Chromium AHS + affected specs, 329 passed.

## Code review heads
- CODE-REVIEW: critical=0 high=0 at b2c783f, 90b81b9, 2f29406, ef68bc9 and 601557e.
- At 8c711ba: CODE-REVIEW: critical=0 high=0. Merge evidence is at the end of this file.

## Evaluator round 4 (final)
Run on HEAD 8c711ba, contract 5c8979fa. The main session authorised this round for the row-4 fix only. Result: PASS 8 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0, so READY.

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | PASS | All 8 install-page tests passed; no Supabase request; RTL |
| 2 | PASS | Text-only test passed (no img, no empty src; named words EN + AR) |
| 3 | PASS | 6 Notifications tests passed; push.spec 39/39 |
| 4 | PASS | ahs-signup 14/14, including status 500 and config 500 (the step still shows, no Turn On, Later goes to the claim). The evaluator's own probe of the blocked Android step shows the install steps |
| 5 | PASS | ahs-foryou 11/11 |
| 6 | PASS | Evaluator's own EN/AR shots compared; button-case passed; CI design-guard passed at 8c711ba |
| 7 | PASS | The 12 specs passed; CI e2e and e2e-webkit (all shards) passed at 8c711ba |
| 8 | PASS | 0 removed lines; 3 hunks, each inside the AHS markers; L1/L2/R1 recorded |

Disputes: none. Re-agreed rows: none.

## Merge evidence
TIER: 2
EVALUATOR: READY head=8c711ba2985b556f5aebf2854f3c65fe0711e530 contract=5c8979fa
CODE-REVIEW: critical=0 high=0 head=8c711ba2985b556f5aebf2854f3c65fe0711e530

## Integration (2026-12-17)
- Zeeshan approved shared changes L1, L2, R1 ("approve L1 L2 R1").
- L1: `ahsCard(card);` placed in `forYouCards` between the Marketplace to-dos and the deadline tier; branch wrapper deleted.
- L2: `jc_push_status` default added to the shared stub defaults; branch wrapper deleted.
- R1: ROADMAP entry marked DONE (#98).
- main (MET-a #99, H26 #97, R8F #96) merged in first. Affected specs (ahs-*, landing, push, push-groups, hv2) on mobile: 112 passed.
