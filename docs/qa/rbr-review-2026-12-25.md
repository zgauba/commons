# RBR stage 1 — review (2026-12-25)

Contract: `docs/plans/RBR-contract.md`. Tier 2 (screen logic: no database, RPC, sign-in or personal-data change).

## Tests
- Chromium, affected specs (`hds-landing`, `landing`, `hds2-flash`, `app-manifest`, `hdr-lockup`, `home`, `ntb-header`, `a11y`): 171 / 171.
- Chromium, also `account`, `home-v2`, `section-names`, `modules` before the clean-ups: the only failure was `home.spec.js` "My Home header" (it counted one drawing in the logo; there are two now), updated and passing.
- WebKit (`hds-landing`, `landing`, `hds2-flash`, `hdr-lockup`, `ntb-header`), before the clean-ups: 87 / 87.
- Full suite on both engines: GitHub (`e2e`, `e2e-webkit`).
- Found by `hds2-flash` while building: the drawn name was missing until `landing.js` loaded, because the first draw used a helper that was not there yet. Fixed: `jcWordmark` uses nothing from another file.

## Pictures looked at (contract row 7)
- `docs/qa/rbr/front-en.png`, `front-ar.png` (320 / 375 / 430), beside the approved mockup, which stays outside this public repo. English matches; differences are the contract's: a seventh section, no sample card, today's credit under the new footer line, the "starting small" note and the legal links kept. Arabic mirrors correctly; the picture itself is not mirrored.
- `docs/qa/rbr/signed-in-before-after.png` (home EN + AR, Events): only the name's lettering and green change.
- Desktop (1280, EN) and the "Opens Soon" card at 375: fine.

## UI review
| Level | Finding | Disposition |
|---|---|---|
| Nice to have | Some section lines wrap to two lines at 320 px | Accepted: readable, nothing cut |
| Nice to have | Loose gap above "Commons is starting small" | Accepted: same spacing as before |

Contrast is at least 6:1 for every text on the page; every section row is 44 px tall.

## Help (contract row 8)
Searched `commons/help/*.js` for: front door, signed out, sign up, tagline, neighbourhood software, what you can do, home page, start page. One mention of this page: `content-start.js` "On the Commons start page, tap Join on your community" (EN + AR), still true. Nothing to change.

## Files (contract row 11)
The PR's file list holds one file from the handoff folder, `commons/assets/communities/jubail-dark.webp`. `grep -r "og:image" commons` finds nothing.

## Code review findings
| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | Stale comment over the lockup wrappers in `landing.js` | Fixed |
| 2 | Low | Join re-declared the shared outlined-button style | Fixed: uses `go ghost`, only its colours differ |
| 3 | Low | Second copy of the place-name fallback | Fixed: shared `jcPlaceName` in `nav.js` |
| 4 | Low | Leftover wrapper in the community card | Fixed: removed |
| – | Note | The event-look test set the look by hand | Fixed: opens a Halloween event |
