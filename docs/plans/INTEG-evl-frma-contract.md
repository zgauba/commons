# INTEG evl-frma — contract
Status: built 2026-12-23; **approved by Zeeshan 2026-12-23 ("approve all")** of `docs/plans/EVL-shared-changes.md` (S1, S2, S4, S5) and `docs/plans/FRM-a-shared-changes.md` (S1–S8). EVL S3 (one `docs/architecture.md` line) is applied in the manifest closeout PR zgauba/commons#188 instead, so the two PRs don't both edit that file.
Scope: the listed edits to existing lines of protected files, plus the ROADMAP status lines the 2026-12-23 session close asked for (EVL / B5 / FRM-a done; R8 item "re-consent prompt for existing members + in-app policy change notice", B5 option A). No new behaviour, no database change.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **EVL S1**: ROADMAP EVL entry is done (#183), "Request an Event" replaces "Suggest an Event", the Decided line is added | `git diff origin/main -- docs/plans/ROADMAP.md` | Pass |
| 2 | **EVL S2 + FRM-a S2–S7**: `ev_past`, `ev_none`, `bk_mine_none`, `bk_none`, `mk_none`, `mk_mine_none`, `mk_b_none`, `mk_b_mine_none`, `pt_none`, `pt_mine_none`, `ca_none_public`, `cm_empty`, `cm_info_empty` gone, EN + AR (26 lines); nothing in the app reads them | `grep -rnw <key> commons tests` outside `assets/strings` returns only `s14_events_audit.test.sql`'s SQL variable `ev_past` (not a string key); no dynamic `"_none"` key building; `strings-parity.spec.js` passes | Pass |
| 3 | **FRM-a S8**: `ca_cats_none` kept | `grep -rnw ca_cats_none commons` = `cats/reports.js:79` + both pack lines | Pass |
| 4 | **EVL S4**: `landing.js` `explainHtml` calls `jcExplainHtml`; `index.html` loads `blocks.js` before `landing.js`; output HTML identical | node harness: old vs new `explainHtml` on 5 keys → identical strings (851 chars); `home-v2.spec.js` passes | Pass |
| 5 | **FRM-a S1**: `jcNoHomeHtml` is `jcEmptyHtml(id, key, { b: "home_claim", btn: … })`; `jcEmptyHtml` moved above it, FRM marker block gone; the no-home screens look the same | `/shot pets/?tab=mine member-no-home`: main vs this branch PNGs byte-identical; `frm-empty`, `pets`, `courts`, `marketplace*`, `events` specs pass | Pass |
| 6 | **EVL S5**: the two EVL marker lines in `app.css` are gone (rules kept) | `grep -c EVL commons/assets/app.css` = 0; `node tests/ci/design-guard.mjs` OK | Pass |
| 7 | **ROADMAP**: status line 2026-12-23 (EVL ✓ #183, B5 ✓ #185, FRM-a ✓ #187, FRM-b next); First-run entry names FRM-plan and FRM-a done; R8 Privacy line says 1.1; new R8 item for re-consent + policy change notice | `git diff origin/main -- docs/plans/ROADMAP.md` | Pass |
| 8 | **No regressions** | 552 mobile tests in 14 affected specs passed locally; CI full suite | CI pending |
| 9 | **Shared-changes files** mark each item and name this PR | `grep -n "Integration status" docs/plans/EVL-shared-changes.md docs/plans/FRM-a-shared-changes.md` | Pass |
| 10 | **Help pages** (standing rule): no help text changes; Help reads none of the deleted keys | `grep -rnwE "ev_past\|ev_none\|bk_none\|pt_none\|mk_none\|cm_empty" commons/help` empty | Pass |
