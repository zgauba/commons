# HV2 — shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: proposed 2026-12-14, for Zeeshan to review; applied at integration. Line numbers are from `main` at `8657bb8`;
re-find each by its text at build time (MK-b and R6b will have moved them).

## 0. Recommendation: HV2 owns `landing.js` outright once MK-b, MK-d and R6b have merged

`landing.js` has no lane block, and HV2 rewrites most of its hub half — listing that rewrite line by line as "before →
after" would be a second copy of the PR diff that goes stale the moment MK-b and R6b land their own edits (MK A2, R6
S2 / S2b). Once those are merged, no other lane's plan touches `landing.js` (PV2: "Not touched"; MK and R6: only the
edits above). So:

- **Proposed:** after MK-b, MK-d and R6b are merged, `PARALLEL-lanes.md` marks `commons/assets/landing.js` as
  **owned by HV2** (removed from the protected list for HV2's PRs). HV2c edits it as a normal file; code review covers
  it. If another lane starts while HV2c is open, it adds nothing to `landing.js` and writes its need here instead.
- If MK-d slips, HV2 can still take ownership after MK-b + R6b; MK-d's Borrow branches in `landing.js` then go
  through HV2 (MK-d adds no `landing.js` lines of its own beyond A2's inert `borrow` parts, already in MK-b).
- Everything below §1 is the list of edits to **other** protected files (and to code other lanes own), which stays
  under the lane rule regardless.

`PARALLEL-lanes.md` is not protected; the ownership line is added there by whoever runs the integration, with
Zeeshan's OK on this file.

## 1. `commons/assets/landing.js` — what the HV2c rewrite removes or changes (for review; owned per §0)

| # | Where (by text) | Change | Why | Proof |
|---|---|---|---|---|
| L1 | `moduleCard(key, enabled)` (today lines 44–50, plus MK A2(a)'s `mkNoteKey` line and Borrow href) | **Replaced** by `tileHtml(key, enabled)`: `<a class="tile">` with icon, `jcModTitle`, the fixed `hv2_tile_<key>` line; Borrow's href stays `marketplace/?tab=borrow`; off core modules render a non-link tile with a "Coming Soon" chip (Q3) | Tiles (H2, A6) | `home-v2.spec.js` tiles; `section-names.spec.js` |
| L2 | `petAlerts` / `petAlertsHtml` / `loadPetAlerts` (today lines 147–172) | **Deleted**; the missing / seen-out lines become For You cards from `jc_home_for_me` | Fixed tiles (H2); one read (H8) | `pets.spec.js` updated case; call log shows no `jc_pets_alerts` |
| L3 | MK A2(b) block `mkNote*` / `loadMkNote` (added by MK-b) | **Deleted**; the Marketplace cards come from `jc_home_for_me.market` | H6: For You replaces MK's interim notice | `home-v2.spec.js` Marketplace cases; MK's "Marketplace notice on the home" case removed from `landing.spec.js` |
| L4 | `renderHub()` keys list + `el("cards")` (today lines 173–191, as changed by MK A2(c) and R6 S2) | **Rewritten**: tile keys `events, bookings, pets, cats?, marketplace?, borrow?, community` (`?` = only while on); draws `#foryou`, `#tiles`, `#explain`; calls `loadForYou()` instead of `loadPetAlerts()` / `loadMkNote()`; `el("tagline")` becomes the home line (`jcHomeLabel` · village name) | Layout to the mockup | `home-v2.spec.js`; `landing.spec.js` updated |
| L5 | New functions after `renderRoleNotes` | **Added**: `loadForYou`, `forYouCards(d)` (tiering, coalescing, cap 4), `forYouHtml`, `explainHtml`; `pageshow` listener re-reads when `persisted` | For You (H5, H6), H4 | `home-v2.spec.js` |
| L6 | `var hubHome` comment "for the greeting" | Comment → "for the home line" | Accuracy | — |

Unchanged on purpose: `LISTED`, `DEFAULT_CFG`, `applyBrandTokens`, `renderAuth`, `renderPicker`, role notices,
`startPage`, `render`, `loadConfig`, `setMode`, the boot sequence.

## 2. Changes to other protected files

### S1 — `commons/assets/strings.js` (core): remove hub keys with no caller after HV2c
| Line (today) | Before | After | Why | Proof |
|---|---|---|---|---|
| 316–317 (EN) | `hub_pets_missing_1: "1 missing pet", hub_pets_missing_n: "{n} missing pets",` / `hub_pets_seen_out: "{n} was seen out · {t}",` | *(deleted)* | Only `landing.js` used them (L2) | `strings-parity.spec.js`; `grep -rn "hub_pets_" commons/` = 0 |
| 684–685 (AR) | the AR twins of the above | *(deleted)* | same | same |
| 201 (EN) / 569 (AR) | `hub_hello: "Welcome, {h}",` / `hub_hello: "أهلاً، {h}",` | *(deleted)* if the home line (L4) has no other caller — check at build | The mockup's home line replaces the greeting | `grep -rn "hub_hello" commons/` = 0 |

New HV2 keys do **not** go here: they go in a new pack `commons/assets/strings/hv2.js` (HV2-owned), loaded by every page
after `strings/r6.js` (one `<script>` line in each page's `index.html`; none of those HTML files is protected).

### S2 — `commons/assets/strings/mk.js` (MK's pack, after MK merges)
| Before | After | Why | Proof |
|---|---|---|---|
| `hub_mk_note_1`, `hub_mk_note_n` (EN + AR), added by MK-b for A2 | *(deleted)* | L3: the interim notice is gone | `grep -rn "hub_mk_note" commons/` = 0; parity spec |

### S3 — `tests/e2e/specs/backends.js` (no HV2 block)
| Where | Change | Why | Proof |
|---|---|---|---|
| End of file, after the R6 block (or where the blocks were, if already deleted) | **Add** `homeBackend(opts)` (a `jc_home_for_me` fixture builder: full, empty, failed, partial `failed`, per-role) and its own `Object.assign(module.exports, { homeBackend });` line | Fixtures for `home-v2.spec.js` | `home-v2.spec.js` |
| Each shared member backend that lands on the hub (the base member handler set; `petsBackend` line ~544 keeps `jc_pets_alerts` for cached-page realism) | **Add** `jc_home_for_me: () => ok({ v: 1 })` to the default handlers, so specs that open the hub draw the empty card instead of the failure state | Otherwise every hub visit in other specs shows "Couldn't load your updates" (harmless, but noisy in screenshots) | Full suite green; `/shot` sweep |

### S4 — `commons/assets/app.css`: **no change**
Loaded by `index.html` (not edited). The For-you card rules live in the new `commons/assets/home.css`. If the card is
later promoted (2nd use, e.g. MK's Mine cards), that PR moves it into `app.css` under the design.md §10 rule.

### S5 — `docs/plans/ROADMAP.md`
| Where | Change | Why |
|---|---|---|
| "### Commons home v2" (line 645) | Add the decisions H1–H8 and a link to `HV2-plan.md`; strike "Decide with the mockup: a small fixed Commons icon…" (decided: A) and "Check the hub's load cost…" (decided: one read) | Plan of record |
| Same section, at HV2c merge | Mark ✓ with PR numbers; move "other organizer queues as to-dos", "sign-up close date" and "birthday shout-out" to follow-ups | Closeout |

### S6 — `docs/architecture.md`
| Where | Change |
|---|---|
| LAST VERIFIED + the functions layer | After the HV2a apply: `jc_home_for_me` (+1 authenticated function), `jc_cat_reports_list` volunteer branch (read-only, no contact), `jc_pets_alerts` "no caller since HV2c (kept for cached pages)" |
| `[repo]` landing line (line 31 / 33) | Hub = For You · Explore tiles · What You Can Do Here; 3 reads per visit |

### S7 — `commons/assets/strings/cats.js` (Cats pack): the report form's privacy copy after HV2a (HV2b)
**Approved by Zeeshan 2026-12-15, applied on #67.**
HV2a (live 2026-12-15) lets Cats volunteers read **open** cat reports (place, note, pin, photo; never the number or the
reporter's home). Three lines on the report form still promised "coordinators only". **Applied on `feat/hv2b-…`** because
`cats-reports.spec.js` ("the report form says volunteers see the open report …") asserts the new text; for Zeeshan's review.
Found by the HV2a security review (L3, `docs/qa/hv2a-review-2026-12-15.md` finding 10).

| Key | Before | After |
|---|---|---|
| `ca_rp_photo_who` | "Only you and the Cats coordinators see it. If they add it as a new cat, it may become that cat's photo, seen by every neighbour on Commons." | "Only you, the Cats coordinators and, while the report is open, Cats volunteers see it. If a coordinator adds it as a new cat, it may become that cat's photo, seen by every neighbour on Commons." |
| `ca_rp_privacy` | "Cats coordinators see this report and your home; volunteers and residents don't. Matched to a cat, only the time and your pin go into its history. Deleted 30 days after it's closed." | "Cats coordinators see this report and your home. Cats volunteers see the report while it's open, never your home or number; residents don't. Matched to a cat, only the time and your pin go into its history. Deleted 30 days after it's closed." |
| `ca_rp_confirm_1` | "The Cats coordinators will see your photo." | "The Cats coordinators and volunteers will see your photo." |
| `ca_rp_photo_who` | "لا يراها إلا أنت ومنسّقو القطط. إذا أضافوها كقطة جديدة، فقد تصبح صورة تلك القطة، ويراها كل الجيران على Commons." | "لا يراها إلا أنت ومنسّقو القطط، ومتطوعو القطط ما دام البلاغ مفتوحاً. إذا أضافها منسّق كقطة جديدة، فقد تصبح صورة تلك القطة، ويراها كل الجيران على Commons." |
| `ca_rp_privacy` | "يرى منسّقو القطط هذا البلاغ ومنزلك، ولا يراه المتطوعون ولا السكان. إذا رُبط بقطة، فلا يُضاف إلى سجلها إلا الوقت والدبوس. يُحذف بعد 30 يوماً من إغلاقه." | "يرى منسّقو القطط هذا البلاغ ومنزلك. يرى متطوعو القطط البلاغ ما دام مفتوحاً، دون منزلك أو رقمك، ولا يراه السكان. إذا رُبط بقطة، فلا يُضاف إلى سجلها إلا الوقت والدبوس. يُحذف بعد 30 يوماً من إغلاقه." |
| `ca_rp_confirm_1` | "سيرى منسّقو القطط صورتك." | "سيرى منسّقو القطط ومتطوعوها صورتك." |

Proof: `cats-reports.spec.js` (EN + AR text asserts); `strings-parity.spec.js`.

### Not touched
`commons/assets/nav.js` (H1: bar A, no change), `commons/assets/api.js`, `commons/assets/tokens.css`,
`commons/admin/admin.js`, `commons/admin/admin.css`, the module string packs `strings/{events,bookings,pets,admin}.js` (`strings/cats.js`: S7 only).
`tests/e2e/specs/stub.js`: additions only (S3b below).

### HV2c: what the build did with S1–S6 (2026-12-15)
| # | Status | Detail |
|---|---|---|
| S1 | **Applied at integration, #INTEG** (re-grepped `commons/` + `tests/`: no caller) | `hub_pets_missing_1`, `hub_pets_missing_n`, `hub_pets_seen_out`, `hub_hello` (EN + AR, `strings.js`) have no caller after HV2c (`grep -rn "hub_pets_\|hub_hello" commons/ --include=*.js` = `strings.js` only). Leaving them breaks nothing; deleting them is a change to existing lines of a protected file. |
| S2 | **Applied at integration, #INTEG** (re-grepped: no caller) | `hub_mk_note_sell_1`, `hub_mk_note_sell_n`, `hub_mk_note_borrow_1`, `hub_mk_note_borrow_n` (EN + AR, `strings/mk.js`): no caller after HV2c. |
| S3 | **Applied (additions only)** | `backends.js`: an "HV2c additions" block at the end (`hubBackend`, fixtures, its own `Object.assign(module.exports, …)` line). |
| S3b | **Applied (additions only, new)** | `stub.js` default handlers: three added lines in a marked `HV2c` block, `jc_home_for_me` → `{ v: 1, failed: [] }` for a signed-in caller (else `NOT_SIGNED_IN`), so every spec that opens the hub with a module on draws the empty card instead of a 404 → failure box. No existing line changed. |
| S4 | No change (as planned) | `app.css` untouched; the hub's rules are in the new `assets/home.css`. |
| S5 | **Partly applied (addition only); the rest Applied at integration, #INTEG** (both strike-throughs + ✅ DONE heading) | `ROADMAP.md` "Commons home v2": one added line (decisions, PRs, follow-ups). Striking the two "Decide with the mockup …" / "Check the hub's load cost …" sub-items and marking the section ✓ are changes to existing lines: at integration. Before → after: line "- Decide with the mockup: a small fixed Commons icon …" → "~~…~~ decided: no fixed icon (H1)"; "Check the hub's load cost (3–4 reads → maybe one RPC)." → "~~…~~ decided: one read, `jc_home_for_me` (H8)." |
| G1 | **For Zeeshan (gate file) — Applied at integration, #INTEG** | `.claude/app-check.json` `hub` flow, `member` step `expect`: before `"Jubail Commons, 'Welcome, Villa 12', the Events card with See Events, Bookings marked coming soon"` → after `"Jubail Commons, 'Villa 12 · Ain Al Maha', For You (the friendly empty card), Explore tiles with Events as a link and Bookings marked Coming Soon, What You Can Do Here"`. |
| S6 | **Applied at integration, #INTEG** (HV2a `[live]` bullet, callable count, LAST VERIFIED; `[repo]` Commons home v2 landing bullet) | `docs/architecture.md` (functions layer + `[repo]` landing line), as written in S6 above. |

## 3. Non-protected files HV2 edits (for completeness)
`commons/index.html` (hub markup, `app.css` + `home.css` links, `strings/hv2.js` script), every other page's
`index.html` (one `strings/hv2.js` line), new `commons/assets/home.css`, new `commons/assets/strings/hv2.js`,
`commons/cats/cats.js` + `reports.js` (HV2b), specs listed in the plan §8, `docs/design.md` ("Commons home" entry).
