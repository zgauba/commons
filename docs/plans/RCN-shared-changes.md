# RCN — shared changes (protected files, applied at integration after Zeeshan's review)

Marker blocks RCN needs (added by the batch's markers PR, or as the lane's first commit if no markers PR runs):
- `commons/assets/api.js`: `/* === RCN (re-consent) additions === */` … `/* === end RCN === */`
- `commons/assets/landing.js`: `/* === RCN (re-consent) additions === */` … `/* === end RCN === */`
- Inside the `api.js` block, `jcGoConsentScreen()` sets `data-jc-prompt="rcn"` on `<html>` before the hop (FRM-c reads it to skip its intro); an addition inside the block, no existing line changed.

| # | File, location | Before | After | Why | Proof |
|---|---|---|---|---|---|
| S1 | `commons/assets/api.js`, `jcState()`, after the SN-2 name hop (the `if (… name_needed …)` block, line ~272–274) | (nothing: the member result is returned) | `if (jcConsentNeeded(me) && !jcConsentExempt() && jcGoConsentScreen()) { return new Promise(function(){}); }` (helpers in the RCN block) | The hop to the consent screen must run on every page, after the name hop (row 11: name first) | `rcn.spec.js` rows 7, 8, 11 |
| S2 | `commons/assets/landing.js`, hub render, after `renderRoleNotes();` (line ~375) | `renderRoleNotes();` | `renderRoleNotes();` + `renderConsentNote();` | The upcoming-change card draws with the hub (row 10) | `rcn.spec.js` row 10 |
| S3 | `docs/plans/ROADMAP.md`, R8 "Re-consent prompt …" line | "Needs `/plan-change`." | "Planned 2026-12-23 (`docs/plans/RCN-plan.md`): RCN-a DB → RCN-b app." then ✓ with PR numbers | status | — |
| S4 | `docs/architecture.md` | no `jc_private.consent_state`; `jc_me_get` without `consent` | add both at the `/manifest` closeout, plus: migration `20261224100000` in the applied list (once applied), SQL suite check count 3850 (1869 + 1981, as of RCN-a's dry run 2026-12-23; re-count at integration), slice `s73`, and `build_dryrun.sh` now captures `jc_me_get`'s pre-migration definition (`jc_test_fndefs_before`) | manifest drift | — |
