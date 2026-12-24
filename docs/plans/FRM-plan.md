# FRM — first-run screen messages: plan

Asked: Zeeshan 2026-12-21 ("I think we should do both -- first run screen messages and tips"; tips are a separate,
after-launch item). Planned 2026-12-23 with Zeeshan's answers:
- Empty states: **resident + organizer** screens ("Resident + organizer").
- Intro on a module's first visit: **option B**, the longer intro (heading, three rows, Help link, Got It), after
  seeing mockups of A (one line reused from the home's "What You Can Do Here") and B on the real Events page.
- Sign-up hand-off: **"Start here" cards** in For You (no extra sign-up step), leaving once done or dismissed.

## Split
| Part | What | Contract |
|---|---|---|
| FRM-a | One shared empty-state piece + the 13 resident empty states | `FRM-a-contract.md` |
| FRM-b | Organizer / admin empty states (~25) on the same piece | to plan |
| FRM-c | Module intro (option B) per module, seen once per phone ("seen" on the phone only), EN + AR | to plan after FRM-a |
| FRM-d | "Start here" For You cards (pin your home, this week's events) | to plan; `landing.js` is protected |

## Prior art (FRM-a)
| Building block | Existing version | Decision |
|---|---|---|
| Empty message + first step | `jcNoHomeHtml` (`commons/assets/api.js:189`): `p.help` + `.row > a.btn` | EXTRACT into `jcEmptyHtml`; `jcNoHomeHtml` rebuilt on it at integration |
| Empty text styles | `p.sub` (Events), `p.help` (Bookings, Marketplace, Pets, Cats), `p.notice` (The Community) | one style: `p.help.jcempty` |
| First-step buttons | Request an Event (EVL), Ask for a Place (FBR), Post (`#mkPost`/`#mkPostB`), Add a Pet (`#ptAdd`), Pin My Home (`mh_pin_add`) | REUSE; new buttons only where none exists |
| Strings | module packs (protected) | NEW pack `strings/frm.js` (FBR-b's pattern) |

## Screens to match (FRM-a)
| Changed screen | Reference | |
|---|---|---|
| The 13 empty states | Pets → My Pets with no home (`jcNoHomeHtml`) | MATCH |

## Premortem (FRM-a)
- #8 visual drift: one helper, one class, side-by-side screenshots (row 5).
- Users notice different behaviour from the filter / no-match lines: those stay as they are (row 4); only first-run cases change.
- Tests asserting old text (`evl.spec.js` `ev_none`, `courts.spec.js` "No upcoming bookings."): updated to the new keys in the same PR, never deleted.
- Cached pages: a cached module page with the new pack missing would show the key name. The pack loads on the same pages
  as the code that reads it, through the same deploy (as `fbr.js`).
- Parallel lane B5 edits `api.js`: FRM-a adds only inside its marked block (row 8).

## Inventory note for FRM-b (intent check, 2026-12-23)
The FRM-a "Not in scope" list misses these keys; none is a resident first-visit empty screen. Start FRM-b's inventory
from them: `ca_none`, `ca_m_none`, `ca_m_none_col`, `ca_m_none_both`, `ca_rq_none` (programme Reports tab), `ca_tnvr_none`,
`ca_r_none` (Cats programme view / map labels); `pt_map_none`, `pt_out_none` (one pet's own page, like `pt_sightings_none`).

## FRM-b (planned 2026-12-23)
Contract `FRM-b-contract.md`; shared changes `FRM-b-shared-changes.md`. Inventory: every `*_none` / `*_empty` key and "No … /
Nothing …" string read by the organizer screens (`commons/admin/`, programme Cats, Marketplace moderation): **16 first-run
states**, the rest are filter / chip / search results, status lines, pickers or one thing's page (listed in the contract).
- Eight name a button already on the screen (New Event, New Place, Make Invite Link, Make Admin Link, Add a Page, Add a
  Station, Add Area, Log Activity); eight are text only (the list fills from residents or the app). No new or moved buttons.
- Proof: FRM-a's loop `frm-empty.spec.js` gains an organizer table (TRIM rule); old-text tests move to the new keys.
- Files (none protected): `commons/admin/{core,courts,admins,eventadmins,households,info,pets,views}.js`,
  `commons/cats/{cats,log,reports}.js`, `commons/marketplace/moderation.js`, `commons/assets/strings/frm.js` (FRM-b blocks),
  `tests/e2e/specs/frm-empty.spec.js` + the six specs in contract row 5.
- Parallel lanes: FRM-c (module intro) is likely to touch `commons/cats/cats.js` and `commons/marketplace/*.js` too, and
  FRM-c / FRM-d add to `frm.js` and possibly `frm-empty.spec.js`: one markers commit first (FRM-b / FRM-c / FRM-d blocks in
  `frm.js` EN + AR), and integrate one lane at a time.

## FRM-c plan (2026-12-23, contract `FRM-c-contract.md`, shared changes `FRM-c-shared-changes.md`)
Seven intros (the home's tiles), option B, first under the module heading, "seen" = Got It, one phone flag per module.

### Prior art (FRM-c)
| Building block | Existing version | Decision |
|---|---|---|
| Box + rows | Explainer box `jcExplainHtml` (`commons/assets/blocks.js:103`), `.explain` (`app.css:411`); mockup B used it | REUSE (`div.explain.intro`) |
| Heading inside the box | none (mockup B used an inline-styled `p.foot b`) | NEW: `h2` in the box, one CSS rule in the FRM-c block |
| Dismiss + remember on the phone | NTB card: `ntbDismissed` / `ntbSetDismissed`, `jc_ntb_card_off` (`nav.js:331`) | REUSE the pattern (flag + in-memory fallback) in `blocks.js` |
| Help link | `jcHelpUrl(key)` + `JC_HELP_PAGE` (`api.js:480`) | REUSE, no new Help section |
| Module name / icon | `jcModTitle`, `jcIcon`, `jcModHead` (`nav.js:568`) | REUSE |
| Got It button | `.btn.ghost` in `.row` | REUSE |
| Strings | `strings/frm.js` (FRM pack) | REUSE, FRM-c block |

### Screens to match (FRM-c)
| Changed screen | Reference | |
|---|---|---|
| The 7 main screens with the intro open | Events list → Kinds of Events box (`docs/qa/evl/list-{en,ar}.png`) | MATCH |

### Premortem (FRM-c)
- #8 visual drift: same explainer box, one new heading rule; side-by-side screenshots of all seven, EN + AR (row 7).
- Existing tests break because every fresh test phone sees the intro: stub default "seen" (S1, row 10).
- Event night: a first-time visitor's live event sits below the intro (Zeeshan accepted "pushes the first event's Sign
  Up below the fold"); one tap on Got It clears it.
- Cached pages: a page with the new code but an old `frm.js` would show key names; the helper draws nothing (and marks
  nothing) when its heading string is missing, and both ship in the same deploy.
- RCN collision: S3 marker; RCN wins (row 5).
- Rollback: revert the PR; leftover `jc_intro_*` flags on phones are harmless.

## FRM-d plan (2026-12-23)
Contract `FRM-d-contract.md`; shared-file hooks `FRM-d-shared-changes.md` (S1, S2 in `landing.js`).
- Two Start Here cards in For You: "Put Your Home on the Map" (only while the home has no pin) and "See What's On"
  (account joined ≤ 14 days ago, Events on). Placed after the to-dos, before the notifications card.
- Done: pin from `home.pin_set_at`; See What's On when tapped. Dismiss on either. Done / dismissed kept on this phone
  only (no server state, no migration; `jc_prefs_set` rejected: whole-object replace races My Home's bar settings).
- Prior art: For You card (`fyCardHtml`), NTB3 Dismiss beside the link (`ntbDismissHtml`, `.fyseen`), INB focus after a
  dismiss (`inbFocus`), NTB phone flag (`ntbDismissed`). Screen to match: the NTB3 notifications card (MATCH).
- Marker blocks: `landing.js` `/* === FRM-d (Start Here cards) additions === */`; `strings/frm.js` an FRM-d block in the
  EN and AR objects (beside FRM-b's and FRM-c's). No CSS: reuses `.fy`, `.fynews`, `.fyseen`.
- Open: Q1 (end sign-up on the Commons home instead of My Home), see the contract.
