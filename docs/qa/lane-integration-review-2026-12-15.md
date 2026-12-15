# Lane integration review — 2026-12-15 (PR #69, `chore/lane-integration`)

Closes the first parallel-lane batch: PV2 (#53, #56, #58), R6 (#54, #57, #63), MK (#55, #59–#62), HV2 (#66, #67, #68).
Plan: `docs/plans/PARALLEL-lanes.md` (integration step 5) + the five `*-shared-changes.md` files. Tier: screen logic
(two CSS rules, strings, a gate file); no database change; the manifest was re-queried read-only.

## What changed
- Shared changes applied, each marked "Applied at integration, #69": PV2 §1, §2 (keys deleted), §4, §5; PV2c §6, §7
  (+ `pets.css` stand-ins removed); R6 S2b, S9, S10, S11 (**S2 dropped**: the `renderHub` comment no longer exists after
  HV2c); MK A9 (A6 stays not applied); HV2 S1, S2, S5, S6, G1.
- Before deleting the "unused" keys: `grep` of `commons/` and `tests/` (and dynamic `jcT("prefix_" + x)` builders) = 0 callers.
- Lane markers removed from `admin.js`, `admin.css`, `nav.js`, `stub.js`, `backends.js` (comments only).
  `backends.js`: the three `Object.assign(module.exports, …)` lines folded into one `module.exports` at the end
  (no require cycle; node load = 61 exports, none undefined).
- Tests: `pets-v2.spec.js` + "a refused save says check the other answers" (EN + AR, PV2 §1 proof) and the disabled
  pill look (opacity 0.45 / not-allowed; a picked pill stays at 1).
- Docs: `PARALLEL-lanes.md` lessons (a)–(d); `architecture.md` LAST VERIFIED 2026-12-15 (67 migrations = 67 files;
  SECURITY DEFINER `jc_` callable by anon 3 / authenticated 168; 53 tables, RLS on, 0 policies; modules incl.
  `community` / `marketplace` / `borrow`; e2e sample data, counts only, no personal data); `ROADMAP.md` batch done,
  PV2 / MK / R6 / HV2 headings ✅, before-launch follow-ups (rich.js axe rule, U+061C, 999 / 998 / 997, chip wrap,
  sample data + Sample Neighbour removal), after-launch villa-number estimate and Parcel notice.

## Tests run (local, `--project=mobile`)
| Run | Result |
|---|---|
| strings-parity, landing, home-v2, pets, pets-v2, admin*, community, marketplace*, modules, button-case, a11y, shell | **583 passed**, 0 failed |
| Full suite | **1121 passed**, 0 failed |
| `tests/ci/design-guard.mjs` | OK (only baseline offenders; the `pets.css` rules removed with the shared ones added, no copied body) |
| `pets-v2.spec.js` with `SHOT_DIR` (screenshots) | 16 passed |

## Screens (`docs/qa/lane-integration/`)
| Shot | Looked at |
|---|---|
| `pv2c-list-en.png` | Pets list: amber Good to know chips unchanged in the dark theme; "Please don't feed me" still wraps (ROADMAP follow-up) |
| `pv2c-page-en.png` | Pet page hero chips unchanged |
| `pv2c-edit-en.png`, `pv2c-edit-ar.png` | 4 Personality picks: the other pills faded, same look as the PV2c stand-in |

## Protected files: before → after
| File | Before | After | Entry |
|---|---|---|---|
| `commons/assets/strings/pets.js` | `pt_err_BAD_FIELDS` "… Check the name (up to 40 characters) and description (up to 280)." (+ AR) | "… Check the name (up to 40 characters), the description (up to 280) and the other answers." (+ AR "… وباقي الإجابات.") | PV2 §1 |
| `commons/assets/strings/pets.js` | `pt_desc`, `pt_desc_help` (EN + AR) | deleted | PV2 §2 |
| `commons/assets/tokens.css` | light block has no `--jc-warn` | `--jc-warn:#8a5a00;` in `[data-theme="light"]` | PV2c §6 |
| `commons/assets/app.css` | no disabled pill rule | `.opts button:disabled{opacity:.45; cursor:not-allowed}` | PV2c §7 |
| `commons/assets/landing.js` | "The Community (map + directory) has no module flag: every member has it once their home is pinned" | "The Community is a switchable module since R6" | R6 S2b |
| `commons/assets/strings.js` | `hub_hello`, `hub_pets_missing_1/_n`, `hub_pets_seen_out` (EN + AR) | deleted | HV2 S1 |
| `commons/assets/strings/mk.js` | `hub_mk_note_sell_1/_n`, `hub_mk_note_borrow_1/_n` (EN + AR) | deleted | HV2 S2 |
| **`.claude/app-check.json` (gate file)** | hub `member` expect "Jubail Commons, 'Welcome, Villa 12', the Events card with See Events, Bookings marked coming soon" | "Jubail Commons, 'Villa 12 · Ain Al Maha', For You (the friendly empty card), Explore tiles with Events as a link and Bookings marked Coming Soon, What You Can Do Here" | HV2 G1 |
| `commons/admin/admin.js` | lane comment + 9 `=== PV2/MK/R6 … ===` marker lines | removed (code kept) | PARALLEL step 5 |
| `commons/admin/admin.css`, `commons/assets/nav.js` | 3 marker lines each | removed | step 5 |
| `tests/e2e/specs/stub.js` | `// === HV2c … ===` / `// === end HV2c ===` | one plain `// HV2c: …` comment | step 5 |
| `tests/e2e/specs/backends.js` | 4 block markers; `module.exports` mid-file + 3 `Object.assign(module.exports, …)` lines | markers gone; one `module.exports` at the end with the same 61 names | step 5 |
| `docs/architecture.md` | LAST VERIFIED 2026-12-14 (MK-a), authenticated 136 | LAST VERIFIED 2026-12-15 re-query, authenticated 168, R6 / MK / HV2 / sample-data bullets | PV2 §4, R6 S9, MK A9, HV2 S6 |
| `docs/plans/ROADMAP.md` | step 6 "not started"; PV2 / MK / R6 / HV2 open | ✓ done with PRs; follow-ups added | PV2 §5, R6 S10/S11, MK A9, HV2 S5 |

## Code review (`code-reviewer` agent, 2026-12-15, head 1d71d55)
0 critical, 0 high, 0 medium. 1 low: the 168 / 252 counts are live and can't be checked from the repo (the chain
137 → 159 → 168 is consistent); older "137 incl. anon 3" wording predates this PR. **Disposition:** accepted as is;
counts were taken read-only from live today. The reviewer confirmed: every change matches its entry; deleted keys have
no caller (incl. dynamic builders); marker removal touched comments only; `backends.js` exports all 61 old names with no
TDZ or cycle; the new tests fail on revert; the light `--jc-warn` and `.opts button:disabled` have no effect outside
their intended use today. Screenshots: stub fixtures only (no personal data), checked by the integrator.
Commits after the reviewed head only swap the "#INTEG" placeholder for "#69" in the shared-changes files and add this note.

## Merge evidence
No evaluator run: this PR has no `-contract.md` (the plan is the five shared-changes files, checked row by row above),
and it changes the gate file `.claude/app-check.json`, so merge-check answers ASK whatever the evidence: Zeeshan merges.
TIER: 2
CODE-REVIEW: critical=0 high=0 head=1d71d55b777a2bbe33bf06a2f0fa34643382446f
