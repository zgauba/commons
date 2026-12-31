# SMF: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: written up 2026-12-31. **The two protected files (`api.js`, `strings.js`) are applied in a commit of their own, `717f7f0e`, on `fix/smf-small-fixes`, for Zeeshan to review in the pull request.** `design.md` is applied with them; the app part's `architecture.md` line and ROADMAP ticks are applied on the branch shared with RB3-j; those of the database part are not.

Two things differ from the table below, both narrower:
- The community handed over by the app counts **only on Help pages**, not for the whole tab. Otherwise someone who goes on from Help to sign in in Safari could be kept on the wrong community.
- Both files still work if an older `theme.js` is loaded beside them (`window.jcFromApp ?`).

As first written: Contract: `docs/plans/SMF-contract.md`. The code here is a sketch: the build writes and tests the final lines. Line numbers are `main` at e5a1bc34.

## With pull request 2 (app), item H
| File | Before | After | Proof |
|---|---|---|---|
| `commons/assets/api.js`, line 535 | `jcOpenInSafari("x-safari-" + a.href)` | `jcOpenInSafari("x-safari-" + jcCarry(a.href))`, with a small new function after it: adds `app=<look>.<language>.<community>` before the `#` | `hlf-help.spec.js`, rows 15 to 17 |
| `commons/assets/api.js`, `jcCommunity()` (line 29) | link, then this phone, then this tab | the same, but a community handed over by the app counts for its tab before the phone's, and isn't stored | row 16 |
| `commons/assets/strings.js`, `jcLang()` and `jcSetLang()` (lines 649, 657) | reads and always stores `jc_lang` | a language handed over by the app counts for its tab; setting that same language stores nothing; another one, tapped by the person, is stored and ends the handed-over one | row 16 |

`commons/assets/theme.js` isn't protected: it reads the value in the head, checks it, keeps it for the tab and takes it out of the address.

## `docs/design.md`, "Photo + viewer", Markup
Before: `and one call with {icon} (Marketplace)`. After: `Marketplace and Borrow: their own, also in the viewer, SMF`. With pull request 2.

## `docs/architecture.md`
- With pull request 1, in the database list: migration count, `20261231120000 smf_join_requests`, the two triggers on `jc_home_invites` and `jc_home_members`, and the rule "a request ends when the person gets a home, their account goes or the home empties". `jc-photo-purge`: its new version number and the exact package version.
- With pull request 2: Help opened from the iPhone app carries look, language and community in `?app=`, for that tab.

## `docs/plans/ROADMAP.md`
- With pull request 1: ✓ on "Waiting for You keeps people…" (74), "Deleting an account while waiting…", "A request can wait without a new alert", "Accepting an invite at the instant…", and "Pin `supabase-js`…".
- With pull request 2: ✓ on "After an approval at the same moment…", "The Cats page keeps…", "Phone numbers in the page editor…", "A test that fails only on a Mac", and the small fix at the end of the stage 3 Progress line. New: Help opened from the iPhone app, done.
- Applied 2026-12-31 with the paperwork: Zeeshan's two answers on "Someone removed as a member…" and "Waiting for approval, said again", and the NTK entry's new text (`NTK-shared-changes.md` S1).
