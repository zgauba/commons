# FRM-b — shared changes (for Zeeshan's review; applied at integration)

Lane rule (parallel build lanes, 2026-12-14): in protected files FRM-b only **adds** lines inside its own marked block. Any
change to an existing line is listed here instead. Contract row 9. Line numbers as of `main` de12afd (2026-12-23).

## Added in marked blocks (no existing line changed)
- `commons/assets/strings/frm.js` (shared by FRM-a, FRM-b, FRM-c, FRM-d; not on the protected list but edited by three lanes
  at once): `/* === FRM-b (organizer empty states) additions === */ … /* === end FRM-b additions === */` once in the EN
  object and once in the AR object. **Needs a markers commit on `main` first** holding the empty FRM-b, FRM-c and FRM-d
  blocks in both objects.
- No other protected file gets an addition: `jcEmptyHtml` already exists in `api.js` (FRM-a); the organizer screens live in
  `commons/admin/{core,courts,admins,eventadmins,households,info,pets,views}.js`, `commons/cats/{cats,log,reports}.js` and
  `commons/marketplace/moderation.js`, none of them protected.

## Changes to existing lines: accepted by Zeeshan 2026-12-24, applied at integration

S1–S7 delete 30 lines/entries (15 keys × EN + AR); `frm-empty.spec.js` now asserts each replaced key is gone (it kept
`ca_l_none`'s text comparison). S8 applied to `docs/design.md`. FRM-b marker comments in `strings/frm.js` stay until the
whole batch is integrated (removing them now risks conflicts beside the FRM-c / FRM-d blocks).

| # | File | Line today | Proposed | Why | Proof |
|---|---|---|---|---|---|
| S1 | `commons/assets/strings/admin.js` (EN 16, 43, 82, 148, 216, 309, 345; AR 423, 450, 489, 554, 622, 715, 751) | `adm_admins_none`, `adm_ad_none`, `adm_none`, `adm_su_none`, `adm_fb_none`, `adm_hh_none`, `adm_log_none` | delete (EN + AR) | unused once FRM-b reads its `frm_` keys | `grep -rw <key> commons` outside `assets/strings` = nothing; `strings-parity.spec.js` |
| S2 | `commons/assets/strings/bookings.js` (EN 50, AR 218) | `ct_none` | delete (EN + AR) | as S1 | as S1 |
| S3 | `commons/assets/strings/pets.js` (EN 27, AR 221) | `pa_none` | delete (EN + AR). `pa_none_missing`, `pa_none_archived`, `pa_no_match` stay | as S1 | as S1 |
| S4 | `commons/assets/strings/cats.js` (EN 98, 139, 301; AR 430, 471, 633) | `ca_none`, `ca_areas_none`, `ca_rq_none` | delete (EN + AR); on a line that also holds another key (e.g. `ca_rq_none_closed`), remove only that key. **`ca_l_none` stays** (one cat's / station's history and the other Log chips) | as S1 | as S1 |
| S5 | `commons/assets/strings/r6.js` (EN 45, AR 158) | `adm_ci_none` | delete (EN + AR) | as S1 (first-batch lane pack, treated as shared) | as S1 |
| S6 | `commons/assets/strings/fbr.js` (EN 74, AR 151) | `fbr_rq_none` | delete (EN + AR) | as S1 (lane pack, treated as shared) | as S1 |
| S7 | `commons/assets/strings/mk.js` (EN 112, AR 325) | `mk_rq_none` (same line as `mk_rq_none_hidden`) | remove `mk_rq_none` only; `mk_rq_none_hidden` stays | as S1 | as S1 |
| S8 | `docs/design.md` "Empty screen (first run)", Status row (not protected) | "… organizer screens follow in FRM-b" | "Residents' 13 first-run empty lists (FRM-a) and 16 organizer / admin ones (FRM-b)" | design system record | — |
