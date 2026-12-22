# HDS review — 2026-12-22

Change: the signed-out Commons home (the picker page) leads with the large stacked logo — the shared ring at 88 px over
"Commons" at 44 px, the tagline at 17 px (max 300 px) under it, all centred — below the ? · language row on the end edge;
the signed-out tiles take the hub's approved order. Contract `docs/plans/HDS-contract.md` (intent check PASS, contracts
45c64e69 → badb4a22). PR zgauba/commons#167.

Tier: **2 (screen logic)** — layout plus RTL, plus one `landing.js` line (tile order). Reviewer: `code-reviewer`
(rounds at 365ca0f, de9d63a, 64b65e1, dc83c22, 25ee2ff; 0 Critical / 0 High each time).

## What changed
- `commons/assets/home.css`: HDS block keyed on `header:has(~ #picker:not([hidden]))` (signed out, "Finish joining",
  network fallback). Grid header, `.hdr-side{display:contents}`, `.hdr-actions` first on the end edge, lockup as a
  column (ring 88, "Commons" 44/48), tagline 17 px / 1.35, max-width min(300px, 100%). No `:has` → HDR-b header.
- `commons/assets/landing.js`: the signed-out `#feats` array → events, bookings, marketplace, borrow, pets, cats,
  community (the hub's order, HDR row 7; no Organizer tile). No other line of `nav.js` / `landing.js` changes; no
  shared-changes entries.
- Tests: new `tests/e2e/specs/hds-landing.spec.js` (18 tests); `landing.spec.js` signed-out order assertions moved to the
  new order; `hlf-help.spec.js` signed-out half of "headers with the ? fit on one line" now measures `.hdr-actions`
  (the header is deliberately no longer one row).
- Docs: ROADMAP HDS line, `docs/design.md` "Header lockup" signed-out hero note, contract.

## Contract row 5: the new spec fails on the old layout
Run with `commons/assets/home.css` and `commons/assets/landing.js` set to origin/main (spec at 25ee2ff, Chromium
`mobile`): **13 failed, 5 passed**. The measurement assertions are soft, so every check reports. At each of the 6 sizes
(320/375/430 × EN/AR) these fail: ring 88 × 88, ring centred, "Commons" 44px, "Commons" centred, "Commons" under the
ring, tagline 17px, tagline centred, tagline `text-align` center, buttons above the ring. The 6 "Finish joining" cases
and row 10 (old tile order) fail too. The 4 row-4 cases (Sign Up on the first screen) and the screenshot walk pass on
both: row 4 is a guard, not a change. Same spec at the HDS head: 18 passed.
Earlier (365ca0f, before the CSS existed): 12 failed / 5 passed. Row 10 alone with the old `landing.js`: 1 failed.

## Tests
| Run | Head | Result |
|---|---|---|
| Chromium `mobile`, affected specs (hds-landing, hdr-lockup, landing, hlf-help, home, home-v2) | 64b65e1 | 188 passed |
| Chromium `mobile`, hds-landing + landing + home-v2 | dc83c22 | 83 passed |
| Chromium `mobile`, hds-landing | 25ee2ff | 18 passed |
| WebKit (Mac mini), hds-landing + hlf-help + hdr-lockup + landing + home-v2 | dc83c22 | 152 passed |
| CI (full suite, Chromium + WebKit) | dc83c22 | Chromium green. WebKit shard 1: 2 failed in specs this change does not touch (`account.spec.js:619` JWC join `.who` not found; `ahs-signup.spec.js:164` `#cnsHome` not found after a navigation), 568 passed; shards 2–3 green. Both failing tests pass 6/6 on Mac mini WebKit at dc83c22 (`--repeat-each=3`); not seen on other branches' recent runs |
| CI (full suite, Chromium + WebKit) | 25ee2ff | **all green** (the new push ran the suite fresh; nothing re-run) |

## Screenshots (`docs/qa/hds/`, looked at)
`hds-before-{320,375,430}-{en,ar}.png` (origin/main) beside `hds-after-{320,375,430}-{en,ar}.png` (this branch).
- After: ? · language on the right (EN) / left (AR); large ring centred; "Commons" / «كومنز» in the accent green centred
  under it; the tagline centred under that (two lines in English at 320 and 430, one line in Arabic); then Sign Up /
  Sign In, then the tiles in the new order (Events, Bookings / Marketplace, Borrow / Pets, Cats / The Community centred).
- Sign Up's bottom is on the first screen at 375 × 667 and 320 × 568 (asserted by row 4).
- Before: small lockup on the left, tagline right-aligned under the icons, old tile order.
- Sizes match the coordinator's mockup Zeeshan approved (claude.ai artifact MzjfUU1Ru3Bgte47RaznKd: ring 88, wordmark
  44, tagline 17, max ~300).

## Help pages (contract rows 8, 10)
`grep -rniE "logo|tagline|signed.out|before you sign|tile" commons/help/content*.js`: no description of the signed-out
header or of the signed-out tile order. "The language button at the top right of every page" (EN content-start.js) and
«زر اللغة في أعلى كل صفحة» (AR) stay true. content-start.js "{{hv2_explore}} has a tile for each section…" describes the
hub's tiles with no order. No Help change.

## Design rules
No bare element restyled (`header` was already styled by home.css; the new rules target classes). design-guard OK
locally and in CI; baseline unchanged. The `docs/design.md` "Header lockup" row names the signed-out hero variant.

## code-reviewer findings and disposition
| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | No review note on the branch | Fixed: this file |
| 2 | Low | The header shows HDR-b for a moment before `#picker` is shown, then switches to the hero (one layout shift at first paint) | Accepted: sub-second, the signed-out render needs no network; a fix needs markup/JS changes outside the agreed scope |
| 3 | Info | The `hlf-help` signed-out header check is narrower (icon row only) | By contract row 6: the header is no longer one row by design; the hero is measured in `hds-landing.spec.js` |
| 4 | Info | Two edge checks in `hds-landing.spec.js` stay hard `expect` | Accepted: they pass on both layouts, so they hide nothing on the old one |

## Plan conformance
No plan (single-screen change built from the contract). code-reviewer's conformance table: rows 1–4, 6, 9, 10 FOLLOWED
with file:line evidence; rows 5, 7, 8 needed this note (recorded above). No CSS duplicated from `commons/assets/`.

## Open (for Zeeshan)
- The 2 WebKit failures at dc83c22 did not recur at 25ee2ff (fresh run for new code, not a re-run). They look like
  load-timing flakes in the join / sign-up flows (`account.spec.js:619`, `ahs-signup.spec.js:164`); worth a look if
  they come back.
- Not merged by instruction: Zeeshan sees the screenshots first.

## Evaluator
Round 1 (final, head f168819, contract 196dd724): PASS 6 · FAIL 4 · HUMAN 1 → NOT READY. FAIL rows 5, 7, 8, 10: the
review note they name did not exist yet, and the old-layout failures came only from "buttons above the ring" (hard
asserts stopped before the size and centring checks). HUMAN row 2: the 40 → 44 px re-agreement was labelled weaker.
Fixed: soft measurement asserts (25ee2ff), this note, docs say 44/17.

Round 2 (final), 2026-12-22, HEAD a5ddb32, contract c5378819:

| # | Check (short) | Verdict |
|---|---|---|
| 1 | ? and language in one row at the top, end edge, above the logo | PASS |
| 2 | Ring 88×88 shared mark, "Commons" 44 px, centred, never cut (re-agreed) | PASS (dispute accepted; tighter) |
| 3 | Tagline centred, 17 px, ≤ 300 px (re-agreed) | PASS (tighter) |
| 4 | Sign Up on the first screen at 375×667 and 320×568 | PASS |
| 5 | New spec fails on the old layout | PASS (13 failed / 5 passed, size and centring checks fail at all 6 sizes) |
| 6 | Finish joining + fallback get the hero; hub and other bars unchanged | PASS (CI run 50984976830 at 25ee2ff all green) |
| 7 | Screenshots EN + AR looked at; no bare-element restyle; baseline unchanged | PASS |
| 8 | Help checked | PASS |
| 9 | ROADMAP + design.md | PASS |
| 10 | Signed-out tiles in the hub's order, no Organizer tile (added row) | PASS (tighter) |

PASS 10 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY

## Evaluator disputes
| Row | Your claim | Evaluator's second verdict | Outcome |
|---|---|---|---|
| 2 | 44 px is the size in the mockup Zeeshan approved in his own words ("yes mockup is great…"); a larger wordmark on a "large logo" check lowers no bar | PASS, re-agreement labelled tighter | Accepted |

## Merge evidence
TIER: 2
EVALUATOR: READY head=a5ddb32312612e3795eb3c637c6ac2d4253db17b contract=c5378819
CODE-REVIEW: critical=0 high=0 head=25ee2ffd70ab54893fa815e60219e47e62684b6f
