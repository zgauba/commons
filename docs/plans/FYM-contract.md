# FYM — For You: nothing dropped, a More button (contract)

Status: intent check PASS round 2 (683520b7, 2026-12-17); built on feat/fym-for-you-more. Builds on AHS (zgauba/commons#98), which must merge first: both
change `forYouCards` in `commons/assets/landing.js`.

## Zeeshan's words
- 2026-12-17: "Do we need a 4 card limit? why have a limit?"
- 2026-12-17: "we shouldnt be dropping anything... we should have a more button the shows the rest... so i agree with
  your reco... so go ahead and do that"
- The recommendation he agreed to (assistant, 2026-12-17, word for word): "keep the short home, drop the silent cut.
  The home still shows the top 4, in the same priority order. When there are more, a "See all (7)" line opens the full
  For You list. Your To-do / News split and the "Seen ✕" dismiss live on that full list. This belongs in the For You
  inbox lane"

Replaces HV2 plan decision H5 ("For you: at most 4 cards", Zeeshan 2026-12-14) and its test row HV2c #8 ("exactly 4
cards").

## What changes
- `forYouCards` returns every card, in today's order (missing → to-do → deadline → booking); the `.slice(0, 4)` goes.
- `forYouHtml` renders the first 4 cards; when there are more, the rest are rendered hidden and a **Show N More** button
  (shared `.btn ghost`, Title Case) sits under the list. Tapping it shows them in place and the button becomes
  **Show Less**. `aria-expanded` + `aria-controls` on the button; focus stays on the button.
- The expanded / collapsed choice is kept in `fy` state across re-renders (retry, bfcache re-read, language switch) for
  the life of the page; a fresh page load starts collapsed.
- New strings only in a new pack `commons/assets/strings/fym.js` (EN + AR), loaded by every page after `strings/ahs.js`
  (strings-parity.spec.js requires every pack on every page; only the home uses these strings).
- Nothing about which cards exist, their wording or their links changes.

## Out of scope (stays with the For You inbox lane)
The To-do / News split and the "Seen ✕" dismiss from the agreed recommendation are not built here. They stay with the
ROADMAP entry "For You as the notification inbox, with dismiss", which applies them to the full list this lane makes
reachable. Building the More button now, ahead of that lane, delivers the "nothing dropped" part sooner; it does not
replace the rest.

## Lane basis (protected files)
`commons/assets/landing.js` is protected (docs/plans/PARALLEL-lanes.md). FYM changes and deletes existing lines in it
(the `.slice(0, 4)` in `forYouCards`, the body of `forYouHtml`, a new field in `fy`), so under the lane rule those
changes are written up in `docs/plans/FYM-shared-changes.md` (before → after, why, proof) for Zeeshan's review before
merge, as AHS did. The branch carries them so the tests can run; the PR does not merge until he approves them.
`tests/e2e/specs/stub.js` and `backends.js` are not changed; spec fixtures stay inside the new `fym.spec.js`.
`docs/plans/ROADMAP.md` (protected): the FYM entry was added (addition only); marking it DONE is a shared change too.

Overlap with RET (running now, branch `feat/ret-retention-jobs`): RET does not touch `landing.js` but may add a script
tag for its own strings pack to page HTML files. FYM adds one tag per page, after `strings/ahs.js`. Whichever lane merges
second merges main in and keeps both tags (additions only, no rewrite). Expected order: FYM first (app only, no live
migration); RET after its live apply.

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
