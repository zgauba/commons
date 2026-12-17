# FYM — For You: nothing dropped, a More button (contract)

Status: proposed 2026-12-17 (intent check pending). Builds on AHS (zgauba/commons#98), which must merge first: both
change `forYouCards` in `commons/assets/landing.js`.

## Zeeshan's words
- 2026-12-17: "Do we need a 4 card limit? why have a limit?"
- 2026-12-17: "we shouldnt be dropping anything... we should have a more button the shows the rest... so i agree with
  your reco... so go ahead and do that"
- The recommendation he agreed to: "keep the short home, drop the silent cut: the home shows the top 4, in the same
  priority order; when there are more, a line opens the full list."

Replaces HV2 plan decision H5 ("For you: at most 4 cards", Zeeshan 2026-12-14) and its test row HV2c #8 ("exactly 4
cards").

## What changes
- `forYouCards` returns every card, in today's order (missing → to-do → deadline → booking); the `.slice(0, 4)` goes.
- `forYouHtml` renders the first 4 cards; when there are more, the rest are rendered hidden and a **Show N More** button
  (shared `.btn ghost`, Title Case) sits under the list. Tapping it shows them in place and the button becomes
  **Show Less**. `aria-expanded` + `aria-controls` on the button; focus stays on the button.
- The expanded / collapsed choice is kept in `fy` state across re-renders (retry, bfcache re-read, language switch) for
  the life of the page; a fresh page load starts collapsed.
- New strings only in a new pack `commons/assets/strings/fym.js` (EN + AR), loaded by every page.
- Nothing about which cards exist, their wording or their links changes.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | With 6 cards: 4 visible in the priority order, "Show 2 More" under them; tap → all 6 visible in order, button reads "Show Less", `aria-expanded="true"`; tap again → back to 4 | new `fym.spec.js` (fails on main today: only 4 cards exist in the DOM) | |
| 2 | Exactly 4 cards, or fewer: no button; the empty and failed states unchanged | `fym.spec.js` + `home-v2.spec.js` (H5 row 8 rewritten: 4 visible, none dropped) | |
| 3 | Expanded stays expanded after a Try Again re-read and after a language switch; a reload starts collapsed | `fym.spec.js` | |
| 4 | Arabic + RTL: the button reads the AR string with the number, cards in the same order | `fym.spec.js` (AR) | |
| 5 | Looks like today's home: same card list, button matches the existing ghost buttons; EN + AR side by side with the current home | `docs/qa/fym/*.png` + button-case spec + design-guard | |
| 6 | Nothing else breaks: AHS's card still sits in the to-do tier; existing hub specs green | `ahs-foryou.spec.js`, `home-v2.spec.js`, `home.spec.js`; CI full suite | |

## Premortem
- The AHS card order test asserts a cut at 4: update it in the same PR (assert order, not the cut).
- A long list on a small phone pushes the module tiles down only when expanded, which is the person's own choice.
- Re-render resets expansion → covered by row 3.
