# Batch 6 cleanup + "neighbour" spelling (review note, 2026-12-24)

Tier: cosmetic (comments + copy). Asked by Zeeshan: "clean up the batch 6 worktrees and markers... go with the most
commonly used spelling for neighbors".

## What changed
- Lane markers removed: every `=== FRM-b/c/d … additions ===` / `=== end … ===` and `=== RCN … ===` comment line in
  `api.js`, `landing.js`, `blocks.js`, `app.css`, `strings/frm.js`, `tests/e2e/specs/stub.js`, `tests/sql/00_grants.test.sql`. Comment lines only.
- Spelling: counted in `commons/` (JS + HTML): neighbour/neighbours 68, neighbor/neighbors/neighborhood 51. The British
  form wins (legal pages, Help, design.md already use it), so neighbor → neighbour, neighbors → neighbours,
  neighborhood → neighbourhood in app strings, comments and the e2e assertions that quote them.
  - **Left as is:** the `index.html` / `manifest.webmanifest` description "By neighbors, for neighbors": that phrase is
    retired by the rebrand (RBR stage 1, branding decision 2026-12-23), so it isn't re-spelled here. SQL tests: comments only, untouched.
- Worktrees: the eight batch 6 worktrees and their local branches removed (all commits already in main, nothing uncommitted).
- ROADMAP: batch 6 done status + two small leftovers.

## Checks
- `bash .claude/verify.sh`: green. `node --check` on the JS files that lost marker lines: clean.
- Local (Chromium mobile, 2 workers): the 14 changed specs + strings-parity, hlp-help, frm-empty, rcn, fym: 671 passed, 0 failed.
- No screenshots: same words, one letter added; layout untouched.
- Help pages: already spelled "neighbour"; nothing else to change.

## CI flake fixed (not retried)
- `e2e-webkit` shard 2 failed once: `frm-empty.spec.js` "ar intro bookings" at the "first thing after the heading" check (received `null`). Not touched by this PR. Cause: a one-shot `evaluate` read (no auto-retry) while the Bookings view redraws once more after the intro first shows. Fix: the read is now `expect.poll`, the same check retried until the page settles; nothing loosened.
- Local WebKit: the 20 intro tests ×5 (`--repeat-each=5`): 100 passed.
