# FYM: changes to protected files (for Zeeshan's review)

Lane rule (docs/plans/PARALLEL-lanes.md): a lane does not change or delete existing lines in a protected file without
this review. FYM's whole change is inside `commons/assets/landing.js` (protected), so the branch carries these edits so
the tests can run; **the PR does not merge until Zeeshan approves L1–L4 and R1.**

| # | File, where | Before → After | Why | Proof |
|---|---|---|---|---|
| L1 | `landing.js`, `var fy = {…}` | adds `more: false` (and a comment word) | the shown / folded choice must survive re-renders (retry, language switch) | `fym.spec.js` row 3 |
| L2 | `landing.js`, end of `forYouCards` | `return cards.slice(0, 4);` → `return cards;` | the cut is what dropped cards ("we shouldnt be dropping anything") | `fym.spec.js` row 1: 10 cards on the page with HUB_FULL, 4 visible |
| L3 | `landing.js`, `forYouHtml`, the `if (cards.length) return …` line | one line → a block: cards 5+ render as `<li hidden>` unless `fy.more` (reset to folded when 4 or fewer cards); a `Show N More` / `Show Less` button (`.btn ghost fymore`, `aria-controls="fyList"`, `aria-expanded`) under the list; new `var FY_SHOWN = 4` above the function | the home still shows the top 4 in the same order; the rest are one tap away | `fym.spec.js` rows 1, 2, 4; `docs/qa/fym/*.png` |
| L4 | `landing.js`, `renderForYou` | keeps focus on `#fyMore` across any redraw (it had focus before → it gets it after); adds the button handler before the Try Again handler: flip `fy.more`, redraw | keyboard / screen-reader focus stays on the control after the redraw | `fym.spec.js` row 1 (`toBeFocused`) |
| R1 | `docs/plans/ROADMAP.md`, entry "For You: nothing dropped, a More button (FYM)" | mark `✅ … DONE <date> (#<PR>)` at integration | ROADMAP is the plan of record | grep after merge |

Not protected, edited directly: `commons/assets/strings/fym.js` (new), every page HTML (one script tag after
`strings/ahs.js`; strings-parity.spec.js), `commons/assets/home.css` (`.fymore{margin-top:8px}`), `tests/e2e/specs/fym.spec.js` (new),
`tests/e2e/specs/home-v2.spec.js` (its `cards()` helper counts visible cards; the "cut to 4" test now asserts 4 shown,
more than 4 on the page and the button).
