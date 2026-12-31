# RB3-j — changes to shared files, for review

**Applied 2026-12-31 in a commit of its own ("RB3-j shared files"), for Zeeshan to review in the pull request.** Two small differences: ROADMAP names the contract, not the pull request's number, and the four unused keys go in both protected and unprotected packs. Line numbers are main at `e5a1bc34`. `#<PR>` is filled in once there is one.

`commons/assets/app.css` isn't here: this is the one lane in this round that may change shared styles, and it only adds rules, in its own marked block.

## Protected word packs: delete, unused once this lane is built
| File | Lines (English, Arabic) | Key | Why |
|---|---|---|---|
| `commons/assets/strings/bookings.js` | 84, 253 | `bk_off` | Used only by the four old off screens; now `off_line` in `strings/off.js` |
| `commons/assets/strings/events.js` | 7, 258 | `ev_off` | Used nowhere today |

Also unused, in packs that aren't protected: `cm_off` (`strings/r6.js` 25, 162) and `mk_off_help` (`strings/mk.js` 84, 299, used nowhere today).
Kept: `err_MODULE_OFF` (`strings.js`) and `cm_err_MODULE_OFF` (`strings/r6.js`): still the answer when one action is refused.
Proof: `grep -rnw` for the four keys in `commons` and `tests` finds only these lines (and an unrelated `ev_off` variable in `tests/sql/s15`); `strings-parity.spec.js`.

## `docs/design.md`
**New entry after "No home yet":**

### Full-page message (a section that is off, page not found)
| | |
|---|---|
| Status | **Shared** (`jcPlaceHtml(o)` and `jcSectionOffHtml(key, id, cfg, me)` in `assets/blocks.js`, drawn by `jcSectionOff(key, id, cfg, me, paint)`, `.jcplace` in `app.css`, words in `strings/off.js`; RB3-j) |
| Markup | Centred: an 88 px circle with the section's icon in the muted colour (or the Commons ring, always green), `h1`, one sentence, then `ul.setrows` links and full-width buttons |
| Variants / states | Section off: rows for the sections that are open, Back to Commons; a community admin also gets Open Modules · Commons Emails: its own buttons · `404.html`: the same classes written by hand, because it loads only `theme.js` |
| Accessibility | Icon and ring `aria-hidden`; one `h1`; `#view` is `aria-live`, so a change is read out |
| Use / Don't | When the whole page has nothing else to show. An empty list uses "Empty screen"; a failed load uses "Page wait". Never a link to a section that is off, never "off" when the settings couldn't be read |
| Reference | `docs/qa/rb3-j/` |

**§9 "Screens to match", new row:** `| A page with nothing to show but a way on | A section that is off | qa/rb3-j/1-section-off.jpg |`

**"Light and dark":**
- Line 52, before: "(`404.html` repeats the few it needs)". After: "(`404.html` repeats the few it needs, used only when `theme.js` doesn't run)".

## `docs/plans/ROADMAP.md`, RBR stage 3, "Progress" (line 937)
Before: `next: j section switched off, page not found.`
After: `✓ j section switched off, page not found, Commons Emails (#<PR>, RB3-j-contract.md): stage 3 is complete.`

## `docs/architecture.md`
- Line 147, light and dark: "the 28 pages that allow scripts" becomes "every page"; "`404.html` follows the phone with its own few styles" becomes "`404.html` has its own few light styles for when the script doesn't run".
- Line 152, `404.html`, add at the end: `Static; its only script is theme.js, for the Light or Dark pick, and without it the page follows the phone; holds its own copy of the ring and wordmark, checked against nav.js by theme-colours.spec.js (RB3-j).`
- Line 43, Events, add: `With Events off, the page shows the shared off screen and asks the server nothing (RB3-j).`

## `docs/plans/LAUNCH-legal-help.md`, Help table, next free number
`| H14 | Every topic page of a section that is off; Organizers → Community | The Help page of a section that is off keeps its own box ("This section isn't switched on in your community"): give it the new look and words. The section itself now shows what is open and, to community admins, Open Modules: add that to the Modules steps | Rebrand stage 3, section switched off |`

## Nothing else
No change to `nav.js`, `api.js`, `landing.js`, `tokens.css`, `strings.js`, `backends.js`, Privacy Policy or Terms.

Test files the lanes share: `tests/e2e/specs/stub.js` changed (the default settings have Events on when a test's fake server answers an Events call), because Events now honours its switch at the start.
