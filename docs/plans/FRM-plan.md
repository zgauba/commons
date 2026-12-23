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
