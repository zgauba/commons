# TCL review: browser test cleanups (2026-12-22)

Change: `docs/plans/TCL-contract.md`. Tests only (`tests/e2e/specs/`), no app file.

## code-reviewer (read-only, at main c015d27 + the working diff)

Verdict: 0 critical, 0 high.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | — | Hang risk: every `settle(page)` with the body wait runs after held requests are released; every site with a request held on purpose uses `{ network: false }`. The tracker drains on full bodies and rejected fetches. | No change needed |
| 2 | low | `organizer-acts:258`, `admin-courts:514` (`network: false`) count Node-side `calls`, relying on Playwright delivering the earlier request's route event before the sentinel's. | Kept: the normal order, and mutation M6 (admin-courts) went red on the bug. Where to look first if either ever flakes. |
| 3 | low | `cats:882` (D9 "no redraw") would pass vacuously if a redraw came on a timer longer than 0 ms. | Checked: no Cats form redraws on a timer (`grep setTimeout commons/cats/` finds only a 0 ms focus in area rename, which `settle`'s macrotask turn outlasts). Kept. |
| 4 | low | `mapIdle` reads Leaflet private fields (`_panAnim`, `_flyToFrame`, `_animatingZoom`); a Leaflet bump could make it return early. | Kept: Leaflet is vendored at a pinned version; note above `mapIdle` in `settle.js`. |
| 5 | — | Wrapping `window.fetch` on every page: supabase-js calls the global at call time; `keepalive`, `HEAD`, `cache: "no-store"` pass straight through; nothing compares fetch identity. | No change needed |

## Tests

- Chromium, the 24 changed specs: 790 passed (1.9 min); `git status` afterwards shows no file under `docs/qa`.
- Mutation proofs: 6 of 6 red (table in the contract).
- Chromium `--repeat-each=3` on the 13 specs where sleeps were replaced: see the contract, row 5.
- Full suite, Chromium + WebKit: CI on the PR.

## Round 2 follow-ups (2026-12-22)

- Evaluator round 2 row 3: `NTB_SHOTS` (ntb2, ntb-x) and `CRUMBS_SHOTS` (hlp-help:489) still wrote into tracked
  `docs/qa`; they now write only under `SHOT_DIR` (2d10acf). Without it, 147 passed and the tree stayed clean; with it,
  the pictures land in the given folder (6 ntb2, 4 hlp-crumbs).
- CI run 51069700585, webkit shard 2: `hds2-flash.spec.js:51` "page.goto … interrupted by another navigation". A race
  already on main (not in this diff): signing in sends the page home itself (account.js:342 `location.href = NEXT`) while
  the test's own `goto("./")` is starting. The test now waits for the URL to leave `/account/` first. Proof:
  `--repeat-each=5` on WebKit and Chromium, 30 passed.
- Intent: PASS on the contract as first added (84d9bc76) and on today's text (2cc68dad). Row 4 carries a
  `Re-agreed (self)` line.
- Evaluator round 3: row 4 HUMAN (weaker): `strings-parity.spec.js:123` (no page) was missed by the tagging and still ran
  on WebKit. Tagged; row 4's Check again says "every test with no page", now with strings-parity named. WebKit `--list`
  1,617, mobile 1,650, `--grep @nobrowser` 33 passed.
