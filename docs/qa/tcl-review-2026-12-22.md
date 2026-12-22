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
