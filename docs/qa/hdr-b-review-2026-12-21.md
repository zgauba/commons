# HDR-b review — 2026-12-21

Tier: screen logic (header on 28 pages). Reviewers: `code-reviewer` (0 Critical / 0 High; 3 Low, below), own ui-design-review pass on the screenshots.
Suite: whole Chromium project once, 1628 passed (no WebKit by decision). New spec `hdr-lockup.spec.js` (23 tests).

## Screenshots (`docs/qa/hdr/`, prefix `hdr-b-`; `before` = origin/main, `after` = this branch; EN + AR, 375 + 320)
Pairs: `event-topbar`, `home-header`, `pets-heading` (module heading vs today's), and `icons-neighbours-borrow` (96 / 24 / 20 px).
- Home header: ring 36, "Commons" green over "Jubail Island", home line under bell · ? · language on the end edge (left in AR).
- Event top bar at 320 with back + bell + ? + language: "Commons" fits only because, below 360 px, the back button's empty tap margin is pulled in and the lockup gap is 7 px (the spec found "Commons" cut by 9 px before that).
- Pets heading: icon 20 px accent green before the title, on the right in Arabic.
- Hub tiles / Settings bottom bar pairs in row 10 belong to HDR-c.
- Deviations from the mockup: Neighbours' back dots are r 6.56 (mockup 7.5) so the small dot stays the 8% the icon test enforces; Borrow's box is 100 × 100 (mockup 104 wide) so the glyph fills it.

## Comparison with the mockup (re-shot at the final head, EN + AR, 375 + 320)
- `hdr-b-compare-header-mockup-vs-built.png`: the saved mockup board "Final: 36 px, home line under the icons" (Commons home header EN and AR, event page) beside the built screens. Same ring, green "Commons" over the place, home line under the icons on the end edge (left in AR). Differences: the board puts the bell between ? and language, the contract (and the app) order is bell · ? · language; the board's place is bold, so the built place is now bold (700) too.
- `hdr-b-compare-header-320-mockup-vs-built.png`: the same board beside the built home header at 320 px. **Recorded difference:** the board is 375 wide. At 320 the English home line "Villa 12 · Ain Al Maha" wraps to two lines ("Villa 12 · Ain Al" / "Maha") because the lockup keeps ring + "Commons" (≈ 145 px, more in WebKit) and the icon row needs 102 px, leaving ≈ 117 px under the icons. This is by design (contract row 4: a long village shows in full over one or more lines, never overlapping); no line is cut and nothing overlaps. Arabic at 320 fits on one line.
- `hdr-b-after-{home-header,event-topbar,pets-heading}-{375,320}-{en,ar}.png`: the final-head shots; "Commons" is uncut at 320 in both languages (also asserted by `hdr-lockup.spec.js`). The stale earlier `after` shots were replaced. `before` shots are today's (origin/main) counterparts.
- `hdr-b-icons-vs-mockup.png`: Neighbours and Borrow at 96 / 24 / 20 px, mockup SVG (left) beside the built icon (right), nothing clipped. Known differences: Neighbours' back dots are r 6.56 not 7.5, Borrow's box is 100 × 100 not 104 wide (both so the icons keep filling their box and the dot-size rule).
- The mockup has no Arabic event-page board, so the Arabic event top bar is compared against the Arabic home-header board for the lockup.

## UI review (own pass)
No overlap or touching at 320/375/393 in EN/AR (measured). Place is one line; "…" at the 11 px floor. The home line wraps to two lines for a 30-character village without touching the lockup.

## code-reviewer findings and disposition
| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | Low | A returning visitor may see the cached place for an instant on the signed-out picker before it redraws as "Commons" alone | Accepted: cosmetic, sub-second |
| 2 | Low | Arabic header shows the English place when a community has no `place.ar` | By decision (contract: fall back to English) |
| 3 | Low | One cached place per phone, not per community | Accepted: id-checked, never the wrong community |

## Existing test assertions edited
Header-name assertions that read "Jubail Commons" / "E2E Test Commons" in `#homeLink` / `#brand` now read "Commons" + the place (`account`, `events`, `home`, `landing`); `ntb-header` / `ntb-bell` long-name cases stretch the place line (`ntb-x.js` gains a `place` option); `landing.spec` dot-share test names Borrow as the second exception; `stub.js` CONFIG gains `brand.place` (as HDR-a made it live).

## Merge evidence

TIER: 2
CODE-REVIEW: critical=0 high=0 head=f6ea82a2c7aea736bf3876b42ec563fd37311bb3
EVALUATOR: READY head=e6580a3ee6e9fe54f30ce95cccce5e49a9f797be contract=2df6fb5f

Commits after the code review (4a797fc, 6f76e47, e6580a3) change tests, docs and images only; no app code.
