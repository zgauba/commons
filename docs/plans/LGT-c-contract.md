# LGT-c — contract
Status: agreed 2026-12-28 (Zeeshan's "Go" to adding the dark sweep to row 6 and carrying on; intent check)
Plan: `docs/plans/LGT-light-mode-plan.md`, slice c (§7 rows 2, 4, 6 and 7). App and tests, no database change. Built on LGT-b.

Zeeshan's words, 2026-12-27: "keep going with the light mode steps"; "Yes" to a light front door for first-time visitors on a light phone; "Yes..." to seeing pictures before it goes live. These are the pictures he will be asked to accept. Switching light mode on (slice e) waits for that "accept". 2026-12-28: "Go", to adding the before-and-after comparison of the dark screens across every browser test (row 6) and carrying on.

Light mode stays switched off: "in light" below means with the light theme set by the test, as slice e will set it.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | In light, no serious or critical accessibility finding (text contrast included) on any screen the suite scans in dark, English and Arabic wherever it does both | Every existing scan (23 scans in 16 specs, found by searching for `AxeBuilder`) goes through one shared helper that scans the screen in dark, then in light. A test fails if a spec scans without the helper; another shows the helper finds a colour that is unreadable only in light | Pass: every scan runs in both modes, with no exception; review |
| 2 | Bookings, Pets, Cats, Marketplace, The Community, Events, My Home, Account, Organizer Tools, Help, Legal, the front door and the signed-in home are each scanned in light at least once, in English and in Arabic | The screens missing today are added to the loop in `a11y.spec.js`; the review lists which scan covers which section | Pass: table in the review |
| 3 | Pictures of every section's main screens, light beside dark, English and Arabic: same layout, nothing missing or unreadable. Each one looked at, and each problem found is listed with what was done | `docs/qa/lgt/`, taken with `shots/theme-pics.spec.js`; forms, pop-up windows, empty screens and error messages included | Pass: 76 screens, ten sheets |
| 4 | The state at the end of every browser test, taken in light, has been looked over section by section for what the scans can't see (icons, outlines, pictures, pressed and disabled buttons); problems fixed and listed | A light option for the existing sweep; findings in the saved review | Pass: 1,533 screens looked at, nothing to fix |
| 5 | The front door shows the light picture in light and the dark one in dark. Only that one is downloaded, and nothing moves when it arrives | The "RBR row 5" test in `landing.spec.js`, run in both modes, counting the downloads. The light half fails on today's code. "In light" is read from the colours the page is really showing, not from the setting's own mark, so it holds for a light phone too | Pass: both modes |
| 6 | On today's dark Commons nothing changes | Two comparisons, before (`main` without this change) and after, results in the saved review: `shots/theme-pics.spec.js`, all pictures identical; and the dark sweep, the state at the end of every browser test, compared picture by picture. Any sweep picture that differs is looked at and explained: it must also differ between two runs of the same code (a clock, a random picture), or it counts as a change. A dark fault found here is reported, not changed | Pass: 152 of 152 identical; every sweep difference explained in the review |
| 7 | Nothing else changes, and no resident sees light mode | GitHub's full `e2e` and `e2e-webkit` runs on the PR, which include LGT-a's test over all 29 pages | Pass: run 52251867367 on 40a34ca1, Chromium 2,173 and WebKit 2,095 passed, 0 failed |
| 8 | Every colour named in words ("the green pin") in Help and in the app, English and Arabic, is still true in light, or its wording is changed | Search of the strings and Help files for colour names in both languages; each find listed in the review with what it points at in light | Pass: no wording changes needed |
| 9 | The time this adds to GitHub's browser tests is known | The run times of `e2e` and `e2e-webkit` before and after, written in the review | Pass: about 0.7 min longer to wait; table in the review |
| 10 | The front door on a light phone can't be forgotten: it can't be shown while light mode is off, so the plan requires it of slice e, with its own test | The plan's §7 row for it, added in this PR; checked by reading the plan | Pass: §7 row 8b |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Accessibility scans | 23 `AxeBuilder` scans in 16 specs | REUSE all, through one helper |
| Pictures | `shots/theme-pics.spec.js` (LGT-a, LGT-b), `playwright.sweep.config.js` | REUSE, plus a light option for the sweep |
| Front-door picture | `FRONT` in `commons/assets/landing.js` | REUSE, plus the light file from the approved handoff |

Screens to match: every light screen → its own dark version: MATCH in layout, only colours differ.
Cost: none; the front door still downloads one picture. Help pages: searched for colour names (row 8); nothing else, since nothing residents use changes.

Decided (Claude): a colour that fails is fixed in the shared tokens or shared styles, never with a light-only rule inside one section.
Main risk: a scan passes because it ran before the light colours were painted. The helper switches off colour transitions and checks that the page's background really changed before it scans.
