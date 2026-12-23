# FRM-a — shared changes (for Zeeshan's review; applied at integration)

Lane rule (parallel build lanes, 2026-12-14): in protected files FRM-a only **adds** lines inside its own marked block. Any
change to an existing line is listed here instead. Contract row 8.

## Added in marked blocks (no existing line changed)
- `commons/assets/api.js`: `/* === FRM (first-run messages) additions === */ … /* === end FRM additions === */` at the
  end of the file holds `jcEmptyHtml(id, key, o)`, the shared first-run empty screen (`p.help.jcempty` + optional `.row` › `.btn`).
- New pack `commons/assets/strings/frm.js` (lane-owned, EN + AR), loaded by every page right after `strings/evl.js`.

## Proposed changes to existing lines (not made)

| # | File | Line today | Proposed | Why | Proof |
|---|---|---|---|---|---|
| S1 | `commons/assets/api.js` `jcNoHomeHtml` (line ~189) | `return '<p class="help" id="' + id + '">' + esc(jcT(key)) + '</p>' + '<div class="row"><a class="btn" href="../home/">' + esc(jcT("home_claim")) + '</a></div>';` | `return jcEmptyHtml(id, key, { b: "home_claim", btn: { id: id + "Claim", href: "../home/" } });` and move `jcEmptyHtml` above it (out of the FRM block) | one shared piece for "message + first step" (FRM plan, Prior art: EXTRACT). Adds `.jcempty` and an id to the Claim button; text and look unchanged. `jcFmt` leaves a `pt_no_home`-style line with no `{b}` as it is | `frm-empty.spec.js` (reference screen still `p.help` + `.row a.btn`), `courts.spec.js`, `pets*.spec.js`, `market*.spec.js`, `events.spec.js` no-home tests |
| S2 | `commons/assets/strings/events.js` (EN line 8, AR line 260) | `ev_none` | delete (EN + AR) | unused since FRM-a (`frm_ev`) | `grep -rw ev_none commons` outside `assets/strings` = nothing; `strings-parity.spec.js` |
| S3 | `commons/assets/strings/bookings.js` (EN 86, 104; AR 256, 273) | `bk_mine_none`, `bk_none` | delete (EN + AR) | unused (`frm_bk_mine`, `frm_bk_places`) | as S2 |
| S4 | `commons/assets/strings/mk.js` (EN 19, 29, 139, 202; AR 241, 250, 355, 415) | `mk_none`, `mk_mine_none`, `mk_b_none`, `mk_b_mine_none` | delete (EN + AR) | unused (`frm_mk_sell`, `frm_mk_mine`, `frm_mk_borrow`, `frm_mk_b_mine`). `mk_none_filter`, `mk_no_match` stay (row 4) | as S2 |
| S5 | `commons/assets/strings/pets.js` (EN 84, 89; AR 280, 285) | `pt_none`, `pt_mine_none` | delete (EN + AR) | unused (`frm_pt_list`, `frm_pt_mine`). `pt_none_filter`, `pt_no_match` stay (row 4) | as S2 |
| S6 | `commons/assets/strings/cats.js` (EN 98, AR 431) | `ca_none_public` | delete (EN + AR) | unused (`frm_ca_stations`) | as S2 |
| S7 | `commons/assets/strings/r6.js` (EN 23, 28; AR 138, 143) | `cm_empty`, `cm_info_empty` | delete (EN + AR) | unused (`frm_cm`, `frm_cm_pin`, `frm_cm_info`). `r6.js` is a first-batch lane pack, now treated as shared | as S2 |
| S8 | `commons/assets/strings/cats.js` (EN 164, AR 497) | `ca_cats_none` | **keep** (not deleted) | still read by `commons/cats/reports.js:79`, the programme's "which cat is it?" picker on a stray report (organizer screen, out of FRM-a; FRM-b's inventory). Contract row 8 listed it for deletion; re-agreed under the contract table | `grep -rw ca_cats_none commons` = `cats/reports.js` only |
| S9 | `docs/design.md` is not protected | — | FRM-a adds an "Empty screen (first run)" entry next to "No home yet" in the same PR | design system record | — |

## Integration status (2026-12-23)
S1–S7 applied in the integration PR (branch `integ/evl-frma-shared`, contract `docs/plans/INTEG-evl-frma-contract.md`); S8 kept as written; S9 was done in FRM-a. Approved by Zeeshan 2026-12-23 ("approve all"); zgauba/commons#189.
