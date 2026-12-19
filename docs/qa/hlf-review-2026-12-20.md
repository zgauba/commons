# HLF review — 2026-12-20

Change: the "?" goes straight to its Help section (no pop-up), the footer Help link follows the screen, Help opens in a
new tab only when a form has typed input, a clear (×) in every shared search box, My Home install steps as bullets
(HLB §1 + §4). Contract `docs/plans/HLF-contract.md`. Tier 2 (screen logic; shared files approved by Zeeshan).

## Intent check
- Round 1 (contract 694ecc53 by the checker's hash): **FIX**: rows 1, 5, 7, 8 proofs too narrow; adding a "?" to
  Marketplace was a fork in meaning. Contract revised: the "?" stays only where it is today (footer-only keys for
  Marketplace, a pet's add form, the Commons home); every "?" key, every search box and the footer new-tab case proven.
- Round 2 (contract f1696406 by the checker's hash, commit 19ae283): **PASS**.

## Code review (`code-reviewer`)
Round 1, head 3b37875: `CODE-REVIEW: critical=0 high=0 head=3b37875bad76fd1acff8cd50ef43e73d6e747147`

| # | Severity | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | `api.js` typed-input rule 2 keyed only on `form.id`; id-less forms (admin `data-form`, Cats `data-area`) redrawn with typed text as default would open Help in the same tab | **Fixed**: `jcFormKey` = id, else `data-form`, else `data-area`; new test "HLF: typed input in an id-less form (data-form) still counts…" (fails on 3b37875) |
| L1 | Low | `docs/design.md` dialog row and `docs/architecture.md` page-help line still described the pop-up | **Fixed** |
| L2 | Low | Rule 1 flags prefilled forms (edit forms, the email handed over from Join): new tab with nothing typed | **Accepted, documented** in the `api.js` comment (nothing is lost) |
| L3 | Low | Redundant ternary in the helpQ test | **Fixed** |
| L4 | Low | The rule-2 step in the new-listing test sets `defaultValue` by hand (node-level check) | **Accepted**: comment says so; the id-less test covers the same rule |

Round 2 (fixes): `CODE-REVIEW: critical=0 high=0 head=3b37875bad76fd1acff8cd50ef43e73d6e747147+working-tree`; no
findings.

## Removed strings (EN + AR, nothing else used them: grep before removal)
65 `help_<key>_*` keys (`strings.js`: admin 1–6 + title, cats 1–2 + title, court 1–4 + title, courts 1–6 + title,
event 1–4 + title, events 1–3 + title, home 1–5 + title, join 1–4 + title, pet 1–4 + title, pets 1–4 + title,
reset 1–3 + title, signin 1–3 + title; `strings/r6.js`: community 1–4 + title) and `hlp_more` (`strings/hlp.js`).
Added: `search_clear` "Clear search" / "مسح البحث".

## Tests
- Affected specs (16 files, mobile/Chromium): 552 passed, 0 failed (before review fixes); `hlf-help.spec.js` after
  the fixes: 21 passed.
- Full mobile suite (`npx playwright test --project=mobile`, Chromium): run 1 at the end: 1479 passed, 1 failed (the new
  id-less-form test: the events list redrew over the form it injected into `#view`; fixed by injecting into `main` after
  the ? is drawn; 5/5 on a local repeat). Run 2 after the fix: **1480 passed, 0 failed** (3.2 min).
- Removed pop-up assertions (copy that lived only in the pop-up): `courts.spec.js` NF-2 line, `home.spec.js` /
  `account.spec.js` SN-2 lines, `community.spec.js` parcel sentence, `cats.spec.js` sheet text, `pets.spec.js` sheet
  items, `hlp-links.spec.js` 13-panel test (replaced by "HLF: every map entry reaches a real page and section").

## Screens looked at (`docs/qa/hlf/`, phone size, all modules on)
- `topbar-help-{en,ar}.png`: the "?" as a link looks the same as the old button (30px circle beside the language button).
- `search-x-{en,ar}.png`: × at the end side (right in English, left in Arabic), muted ink, vertically centred.
- `myhome-install-{en,ar}.png`: iPhone / Android / password note as head + sub-bullets.
- `help-landed-{en,ar}.png`, `help-landed-section-{en,ar}.png`: the Pets Help page and the My Home section reached
  from the "?".

## Integration (main session, 2026-12-20)

### Code review rounds after the lane

| Head | Result | Notes |
|---|---|---|
| f0fefd3 | critical 0 / high 0 | F1 (a form with no id / data-form / data-area, `admin/views.js:488`, gets no rule-2 memory; no redraw path found) **accepted**; F2 (`jcHelpUrl` re-derives `JC_ROOT`) **accepted**, works as written; F3 stale comment **accepted** |
| a94578c | 0 / 0, no findings | INB test helper waits for For You's last draw |
| a85fd0c | 0 / 0, no findings | FYM test helper, same wait |
| 0cf964f | 0 / 0, no findings | evaluator round 1 test gaps closed (tests + one contract line only) |

### CI flakes found and fixed at the cause (both on main too, not HLF)
- `inb.spec.js` "INB race: a double tap…": failed in CI; **1 in 40 locally on main**. The hub draws For You, then
  redraws it when `jc_push_status` settles; the test's double tap could land on the replaced button. The helper now
  waits for `#foryou[data-ahs-read]` (the page's own settle marker). 150/150 after.
- `fym.spec.js` "FYM row 1": CI read 0 cards; the helper returned before For You loaded. Same wait. 100/100 at 8 workers.

### Evaluator round 1 (final) on a85fd0c: NOT READY (PASS 8 · FAIL 4 · HUMAN 3)
- **Fixed in 0cf964f:** 1b (no ? now asserted on a listing, a pet's edit form and both Commons homes), 5b (the off
  screen's own text), row 5 (Re-agreed line added: tighter), and the `hlp-links` footer test now expects the exact
  `getting-started/#sign-in` target instead of a loose `/help/`.
- **For Zeeshan:** the intent-check PASS is on the round-2 revision (19ae283, written before any code, after the
  round-1 FIX), not on the contract as first added (7b827d9). Rows 1, 7 and 8 read "weaker" than that first draft
  because the round-2 revision applied the intent check's own FIX (the ? stays only where it is today, so no ? on
  Marketplace; "tapping Help" covers ? or footer; AR label proven on the Help index box).
