# INTEG evl-frma — review (2026-12-23)

Tier: screen logic (shared `jcNoHomeHtml` / `explainHtml` refactors, string deletions). Contract `docs/plans/INTEG-evl-frma-contract.md`.

## Code review (`code-reviewer`, uncommitted diff on origin/main f304c36): critical=0 high=0 medium=0 low=0 — APPROVE
- Six `jcNoHomeHtml` callers (bookings ×2, pets, marketplace ×2, events): none inserts into `<ul>`/`<p>`; `.jcstack` = the same 12px column; `#ptNoHome + .row > a.btn` still matches; new `*NoHomeClaim` ids collide with nothing; ids are fixed literals, so `esc(id)` changes nothing.
- `explainHtml` / `jcExplainHtml` callers: `landing.js` (index.html now loads `blocks.js`) and `events.js` (already loads it).
- `jcFmt`: the four `*_no_home` strings have no placeholders; text unchanged.
- Optional note (fixed): the "No home yet" header comment was left above `jcEmptyHtml`; moved back above `jcNoHomeHtml`.

## Evidence
- 552 mobile Playwright tests, 14 affected specs (home-v2, frm-empty, evl, strings-parity, events, courts, pets, pets-v2, marketplace, marketplace-borrow, community, cats, cats-reports, landing): all passed.
- `explainHtml` old vs new, node harness on 5 keys: identical output (851 chars).
- `/shot pets/?tab=mine member-no-home`, main vs branch: PNGs byte-identical (screen checked: "Claim your home first to add your pets." + Claim My Home button).
- `node tests/ci/design-guard.mjs`: OK.

## Zeeshan's acceptance
Zeeshan, 2026-12-23: "approve all, merge zgauba/commons#188 zgauba/commons#189" — covers EVL S1, S2, S4, S5 (S3 in #188) and FRM-a S1–S8 (S8 = keep `ca_cats_none`).
