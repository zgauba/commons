# NTB3 — shared changes (for Zeeshan's review at integration)

Lane rule (CLAUDE.md §11, `docs/plans/PARALLEL-lanes.md`): this branch only **added** lines to protected files, inside
its own `/* === NTB3 (short notifications card) additions === */` block at the end of `commons/assets/landing.js`.
The edit below is the clean version: it changes existing lines, so it waits for your review.

## S1. `commons/assets/landing.js` (protected): one copy of `ahsCard` and `fyCardHtml`

Today the file holds three `ahsCard` and three `fyCardHtml` declarations: the AHS originals, the NTB block's
replacements and the NTB3 block's replacements. The last one wins, so only NTB3's runs.

- **Delete** the AHS `ahsCard` (the one starting `function ahsCard(card){` + `ahsRead();` with `c.m = [jcT("ahs_fy_s1") …`)
  and the AHS `fyCardHtml` (the one before `function renderForYou(){`).
- **Delete** the NTB block's `ahsCard` and `fyCardHtml` (inside `/* === NTB (notifications-off bell) additions === */`),
  keeping `ntbDismissHtml` and the Dismiss click handler there.
- **Move** the NTB3 block's two functions into the NTB block in their place, and delete the then-empty NTB3 block.
- Before → after behaviour: none (the NTB3 versions already run).
- Proof: `ntb-card.spec.js`, `ntb2.spec.js`, `ahs-foryou.spec.js`, `home-v2.spec.js` pass unchanged after the edit;
  `grep -c "^function ahsCard\|^function fyCardHtml" commons/assets/landing.js` gives 2.
- Unused after it: the strings `ahs_fy_s1`, `ahs_fy_s2`, `ahs_fy_s3`, `ahs_fy_open_m`, `ahs_fy_on_m` are read only by the
  AHS `ahsCard`; check with grep before removing any (`ahs_already` and `ahs_wa_ios` are still used by the bell's window).

## Integration status (2026-12-23, PR zgauba/commons#184, branch `integ/fbr-ntb3`)

- S1: applied. One `ahsCard` and one `fyCardHtml` remain (`grep -c "^function ahsCard\|^function fyCardHtml" commons/assets/landing.js` = 2), in the NTB block; the NTB3 block is gone; `ntbDismissHtml` and the Dismiss handler stay.
- Strings: `ahs_fy_s1`, `ahs_fy_s2`, `ahs_fy_s3`, `ahs_fy_open_m`, `ahs_fy_on_m` were read nowhere but the deleted AHS `ahsCard` (grep over `commons/`, `tests/`); deleted, EN + AR. `ahs_already` and `ahs_wa_ios` kept.
