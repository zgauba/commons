# Parallel build lanes: how features share the protected files

Decided by Zeeshan, 2026-12-14. Replaces the blanket "never two build agents on the same files" rule (2026-11-06) for
feature lanes that run at the same time.

## The rule
Each lane builds in its own git worktree and branch. **Protected files** may be edited only like this:

| Edit to a protected file | Rule |
|---|---|
| **Add** new lines (keys, a tab entry, a view, functions, CSS rules, test fixtures) | Allowed, **only inside that lane's own marked block** (`/* === <ID> (<name>) additions === */`) |
| **Change or delete** an existing line, or add anywhere outside the lane's block | **Not done.** Written up in `docs/plans/<ID>-shared-changes.md`: file, location, exact before → after, why, which test proves it. Zeeshan reviews it; it is applied at integration, one lane at a time |

**Strings (split 2026-12-14):** the dictionary is `commons/assets/strings.js` (core) plus one pack per module in
`commons/assets/strings/` (events, bookings, pets, cats, admin), loaded by every page in the order `commons/index.html`
lists them. **Each lane has its own pack file** (`strings/pv2.js`, `strings/mk.js`, `strings/r6.js`, already loaded by
every page): the lane adds its new keys there, EN in the first object and the AR twin in the second, and owns that
file outright. The core file and the module packs are protected.

**Protected files:** `commons/assets/strings.js` and `commons/assets/strings/{events,bookings,pets,cats,admin}.js`, `commons/admin/admin.js`, `commons/admin/admin.css`,
`commons/assets/nav.js`, `commons/assets/landing.js`, `commons/assets/api.js`, `commons/assets/app.css`,
`commons/assets/tokens.css`, `tests/e2e/specs/backends.js`, `tests/e2e/specs/stub.js`, `docs/architecture.md`,
`docs/plans/ROADMAP.md`. A lane that needs a protected file without a marked block adds nothing there: it writes the
need into its shared-changes file.

**Database:** lanes write and rehearse their migrations (`/db-rehearse`, dry run only). Live applies happen at
integration, one at a time.

**Exports:** in `backends.js` a lane exports its fixtures with its own `Object.assign(module.exports, { … });` line
inside its block, never by editing the shared `module.exports` line.

## Integration (one lane at a time)
1. `git diff main -- <protected files>` shows only added lines inside the lane's block; anything else goes back to the lane.
2. Zeeshan reviews `<ID>-shared-changes.md`; the changes are applied.
3. Rebase on `main`, live migration apply (if any), full e2e suite + SQL suite, reviews saved, merge.
4. The next lane rebases on the new `main`.
5. After the last lane merges, delete the empty marker blocks.

## Lanes (2026-12-14)
| ID | Feature | Worktree branch |
|---|---|---|
| PV2 | Pets profile v2 | `feat/pv2-*` |
| MK | Marketplace | `feat/mk-*` |
| R6 | The Community | `feat/r6-*` |
| HV2 | Commons home v2 | after the three above (its main file `landing.js` is protected); mockup only until then |

## Next batch (set 2026-12-17)
- **Every lane runs on the laptop.** No Mac mini lane (Zeeshan, 2026-12-16: "not enough benefit … due to smaller memory"): the bottleneck is review and integration,
  not the number of lanes. The laptop (16 GB) runs at most two browser-test lanes at a time; other lanes run unit or
  SQL tests only.
- **Lane B (Help site install page + For You "Turn on notifications" card, ROADMAP)** starts only once WP-b is on
  `main` (met: #80, merged 2026-12-16). WP-b and lane B both change Notifications strings: lane B adds its keys only
  in its own pack file (`commons/assets/strings/<ID>.js`), never in the protected core `commons/assets/strings.js`.
  Lane B has no ID yet: its `/plan-change` picks one, used for the pack file, the marker blocks and its row below.
- **Before any lane of a batch starts:**
  1. One markers PR lands on `main`: each lane's empty marked block in every protected file it needs, and its own
     pack file, loaded by every page.
  2. Each lane gets one reserved migration version. The markers PR adds this batch's lanes table to this file
     (`ID | Feature | Worktree branch | Migration version`; the "Lanes (2026-12-14)" table is the first batch, all
     merged) with one version per lane. A lane renames nothing at integration; a second migration in a lane takes
     the next free version after every reserved one and is added to the table. This settles the "pick at live-apply
     time, or reserve" choice in the first batch's lessons: from this batch on, reserve.

## Lanes (batch 2, set 2026-12-17)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| AHS | Lane B above, ID picked here: "Add to Home Screen first": `/help/install/` (EN + AR), the optional Stay in the loop step after sign-up, the For You "Turn on notifications" card (ROADMAP R7) | `feat/ahs-*` | `20261217110000` (expected unused: app only) |
| H26 | Halloween 2026 as a past event in Jubail, season totals only (ROADMAP R7) | `feat/h26-*` | `20261217120000` |
| R8F | Small R8 fixes: map tile fallback + Vantor credit, `rich.js` toolbar label + U+061C, Pets chip wrap (ROADMAP R8) | `fix/r8f-*` | `20261217130000` (expected unused); needs no protected file |
| MET | Platform metrics (investor-grade, first-party): daily activity record (Option A), cohorts, funnel, sources, module snapshots, owner Platform metrics page (ROADMAP "Platform metrics") | `feat/met-*` | `20261217140000` |
| RET | Retention jobs: the five build rows of the Privacy Policy's retention table (event answers 30 days after close, "out of treats" reports at close, archived pets at 30 days, organizer log 24 months / notices and status changes 12 months, "Former volunteer" on account deletion; plus a deleted account's id removed from organizer-log targets) | `feat/ret-*` | `20261217150000` |

Marker blocks (this PR): AHS in `landing.js`, `app.css`, `tests/e2e/specs/stub.js`, `tests/e2e/specs/backends.js`;
H26 in `backends.js`. Packs `strings/ahs.js`, `strings/h26.js`, loaded by every page. Browser-test lanes at once: AHS
and R8F; H26 runs its SQL work alongside and its browser specs once R8F is done (laptop limit: two). The For You
inbox lane (DB + app) starts after AHS merges: both change the For You card in `landing.js`.
MET has no marker blocks: its protected-file changes are all in `MET-shared-changes.md`. Browser-test lane: runs its
specs only when fewer than two other browser lanes are running.

## Lanes (batch 3, set 2026-12-17)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| MET | MET-b, the app part of Platform metrics: the daily activity mark, the installed flag on page hits, `?s=wa` join source, the owner-only Platform metrics page (`docs/plans/MET-contract.md` rows 9–11; shared changes A1–A5 in `docs/plans/MET-shared-changes.md`). Merges with or after the Privacy Policy page (its metrics paragraphs must be live before recording starts) | `feat/met-b-*` | `20261218110000` (expected unused: app only) |
| INB | For You as the notification inbox: To do / News, Seen ✕ dismiss stored on the server, items return once when they change (ROADMAP R7, Zeeshan 2026-12-17); builds on FYM's full list | `feat/inb-*` | `20261218120000` |

Marker blocks (batch-3 markers PR): MET in `api.js` (end), `admin/admin.js` (before the start-up code), `stub.js`;
INB in `api.js` (end), `landing.js` (after the AHS block), `app.css` (end), `stub.js`, `backends.js` (after the
exports line). Packs `strings/met.js`, `strings/inb.js`, loaded by every page after `strings/ret.js`. Both lanes run
browser tests (the laptop's limit of two). The `admin.js` split waits until MET merges (MET adds an Organizer Tools row).

## Lanes (batch 4, set 2026-12-18)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| CNS | Legal pack consent: required tick box on the join screen (Privacy Policy + Terms of Use) and required "neighbours see my home's location" acknowledgement on the home-claim step, each logged per account with time + policy/terms version; Terms intro + Privacy §7 back to tick-box wording (ROADMAP R8 "Legal pack", `docs/plans/LEG-contract.md`) | `feat/cns-*` | `20261219100000` |
| ADS | Split `commons/admin/admin.js` into one file per section, no behaviour change (ROADMAP "Split admin.js"; Zeeshan said go 2026-12-18) | `chore/ads-*` | none (app only) |

Marker blocks (this PR): CNS in `landing.js`, `api.js`, `app.css`, `stub.js`, `backends.js` (each after the INB
block). Pack `strings/cns.js`, loaded by every page after `strings/leg.js`. ADS has no marker blocks: it rewrites
`admin.js` itself, so no other lane may touch `admin.js` (or `admin/index.html`) until ADS merges; INB-b and CNS don't.
Main session runs INB (live apply of #117, then INB-b). Browser-test lanes at once: at most two of INB-b, CNS, ADS;
ADS's proof is mostly the joined-files diff, so it runs its full suite last.

## Lanes (batch 5, set 2026-12-20)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| NTB | "Notifications are off" bell + dismissable Home Screen card (`docs/plans/NTB-contract.md`, option A: no server data) | `feat/ntb-*` | none (app only) |
| CMP | The Community map shows places: CMP-a DB → CMP-b map + Places → CMP-c Report Status → CMP-d Organizer Tools (`docs/plans/CMP-contract.md`) | `feat/cmp-*` | `20261221130000` (CMP-a, #155; SQL slice s71), `20270102100000` (CMP-c, `feat/cmp-c-reports`; s97) |
| FBR | Feedback: contact permission, reasons, area admins see their requests: FBR-a DB → FBR-b app (`docs/plans/FBR-contract.md`) | `feat/fbr-*` | `20261221100000` (FBR-a, #154; SQL slice s69) |
| EVL | Events list: kinds, Request an Event (uses FBR's form), Past fold (`docs/plans/EVL-contract.md`); builds after FBR-b | `feat/evl-*` | none expected (SQL slice s70) |
| APP | My Home "App" tab (`docs/plans/APP-contract.md`); builds after NTB merges, before FBR-b's form | `feat/app-*` | none (app only) |

Apply order for live migrations, one at a time: FBR-a, then CMP-a (both replace live bodies: re-read them just
before each apply; CMP-a's `records_retention` edit goes on top of whatever FBR-a left). Build order for the app
parts: NTB → APP → FBR-b → EVL; CMP-b/c/d after CMP-a, in parallel with APP/FBR-b where files allow.
Marker-block lesson (batch 5): no markers PR ran first, so CMP-a created its own `00_grants` block; FBR-a and CMP-a
both picked SQL slice `s69` and the test fixtures `testville69` — CMP moved to s71. Reserve slice numbers here too.

## Lanes (batch 6, set 2026-12-23)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| FRM-b | Organizer / admin first-run empty states, 16 screens (`docs/plans/FRM-b-contract.md`) | `worktree-agent-af0900948746d86e0` | none (app only) |
| FRM-c | One-time module intro, option B, 7 main screens (`docs/plans/FRM-c-contract.md`) | `worktree-agent-aee846e3e7bf190f4` | none (app only) |
| FRM-d | "Start Here" For You cards + sign-up ends on the Commons home (`docs/plans/FRM-d-contract.md`) | `worktree-agent-ae4758123696fe864` | `20261224110000` reserved, expected unused (SQL slice `s74`) |
| RCN | Re-consent prompt + in-app notice of policy changes: RCN-a DB → RCN-b app (`docs/plans/RCN-contract.md`) | `worktree-agent-ae4349e08b5101465` | `20261224100000` (RCN-a; SQL slice `s73`) |

Marker blocks (this batch's markers PR): `strings/frm.js` FRM-b / FRM-c / FRM-d at the top of the EN and the AR object
(a lane writes `key: "…",` with a trailing comma, so no existing line gains one); `landing.js` FRM-d and RCN before the
language button wiring; `api.js` RCN at the end; `app.css` and `blocks.js` FRM-c after the explainer box;
`tests/e2e/specs/stub.js` FRM-c right after the `NET_TRACKER` init script. RCN-a adds its own block after FBR's in
`tests/sql/00_grants.test.sql` as its first commit (a `.sql` file in a markers PR needs the typed merge word).
Build order: batch 1 = FRM-b, FRM-c, RCN-a (dry run only) and the s64 purge-timing SQL test fix, in parallel; batch 2 =
FRM-d and RCN-b, after RCN-a is live (both add to `landing.js`: integrated one at a time). FRM-c reads RCN's
`data-jc-prompt` attribute on `<html>` (set while the re-consent prompt is open). FRM-b, FRM-c and FRM-d each append a
section to `docs/plans/FRM-plan.md`: merged by hand at integration.

## Lanes (batch 7, set 2026-12-30)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| DIG-b2 | Stopping the digest: Resend's messages, the footer link, the `/email/` page (`docs/plans/DIG-b-plan.md`) | `feat/dig-b2-stopping` | `20261230150000` (SQL slice `s89`) |
| RB3-g | Community Cats redesign (`docs/plans/RB3-stage-3-plan.md`); the only lane that may change shared CSS | `feat/rb3-g-cats` | none (app only) |
| RJR | Repeated requests to join the same full home (ROADMAP) | `fix/rjr-repeat-join-requests` | `20261230140000` (SQL slice `s90`) |
| CC-8 | Protocols tab in Community Cats (`docs/plans/CC-8-plan.md`): a DB → b shared Info pieces → c the tab | `feat/cc-8*` | CC-8a: `20261230160000` (SQL slice `s91`); b and c: none (app only) |

No marker blocks: the lanes share no protected file they add to. Lines for `ROADMAP.md` and `architecture.md` go in each
lane's shared-changes file. One local browser run, one rehearsal and one live apply at a time.

## Lanes (batch 8, set 2026-12-30)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| DIG-b3 | The digest's code email, the owner's phone alerts, the health check (`docs/plans/DIG-b-plan.md`) | `feat/dig-b3-codes-alerts` | `20261231100000` (SQL slice `s92`) |
| CC-8c | The Protocols tab in Community Cats (`docs/plans/CC-8-plan.md`); its words go in its own pack, `strings/cc8.js` | `feat/cc-8c-protocols-tab` | none (app only) |
| RB3-i | Organizer Tools and Platform Metrics redesign (`docs/plans/RB3-stage-3-plan.md`); the only lane that may change shared CSS or `commons/admin/` | `feat/rb3-i-organizer-tools` | none (app only) |

No marker blocks. Lines for `ROADMAP.md`, `architecture.md` and any other protected file go in each lane's shared-changes
file. One local browser run, one rehearsal and one live apply at a time.

## Lanes (batch 9, set 2026-12-31)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| DIG-b4 | The sender of the digest (`docs/plans/DIG-b-plan.md`) | `feat/dig-b4-sender` | `20261231110000` (SQL slice `s93`) |
| RB3-j | A section that is switched off, and page not found (`docs/plans/RB3-stage-3-plan.md`); the only lane that may change shared CSS or `commons/admin/` | `feat/rb3-j-off-and-404` | none (app only) |
| SMF | Small fixes (`docs/plans/SMF-contract.md`) | `fix/smf-small-fixes` | `20261231120000` (SQL slice `s94`) |
| DIG-b5 | The digest's two gaps (`docs/plans/DIG-b5-gaps-contract.md`) | `feat/dig-b5-gaps` | `20261231150000` (SQL slice `s98`) |

No marker blocks. Lines for `architecture.md` and any other protected file go in each lane's shared-changes file. One local
browser run, one rehearsal and one live apply at a time.

## Lessons from the first batch (PV2, R6, MK, HV2; integrated 2026-12-15)
Status: all four lanes merged; shared changes applied and every marker block removed at integration (`chore/lane-integration`).

- **Exports in `backends.js`:** the lane blocks sat *above* the shared `module.exports = { … }` line, so a lane's own
  `Object.assign(module.exports, …)` had to go *after* it (or the lane used its own file, as MK did with
  `market-backend.js`). An `Object.assign` inside a block above the line is silently overwritten. Integration folded
  every lane export into one `module.exports` at the end of the file.
- **Migration versions must be unique across lanes.** Two lanes picked timestamps independently and R6a had to be
  renamed. Pick the version at live-apply time, or reserve one per lane in this file.
- **Live sample data can break SQL checks.** A test community with sample data switched on fails checks that assert
  "no live community has X on". HV2a's fix in `tests/sql/build_dryrun.sh`: a temp table `jc_test_modules_before`
  snapshots every community's switches before the migrations under test, and a slice asserts that the migration
  switched nothing on compared with it (s53 MK123, s54 BR55), not that nothing is on.
- **One PR per merge question.** A question-box "Accept + merge" choice passes merge-guard when its question names
  exactly one PR, in `owner/repo#N` form, with merge/land/ship in the question or the option (#57, 2026-12-15); a
  question naming two PRs binds neither (#59). For several PRs ask one question
  each, or use the typed offer phrase and "merge all". (Corrected 2026-12-17: this line first said only a typed
  `merge` passes.)
