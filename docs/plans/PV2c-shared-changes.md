# PV2c — shared changes (for Zeeshan's review; applied at integration, not by the lane)

PV2c adds to the PV2 lane's list in `docs/plans/PV2-shared-changes.md` (on #53). Both items below already have a
lane-local stand-in in `commons/pets/pets.css`; delete the stand-in when the shared change lands.

## §6 `commons/assets/tokens.css`: a light-theme amber (protected file)
**Applied at integration, #INTEG**; the `pets.css` stand-in deleted.
The amber Good to know chip (`.chip.warn`, `--jc-warn` #f2b33c) is ~1.8:1 on the light theme's sand (#fbf7ef), below
4.5:1 (PV2c contract row 5). No page sets `data-theme="light"` today, so nothing a resident sees changes.

- Add to the `[data-theme="light"]{…}` block: `--jc-warn:#8a5a00;   /* ≥ 4.5:1 on sand and white (PV2c) */`
- Then delete from `commons/pets/pets.css`: `[data-theme="light"] .chip.warn{color:#8a5a00; border-color:#8a5a00}`
  and its comment.
- Proof after the change: `pets-v2.spec.js` "PV2c contrast" stays green.

## §7 `commons/assets/app.css`: a disabled look for choice pills (protected file)
**Applied at integration, #INTEG**; the `pets.css` `.pttog:disabled` stand-in deleted; `pets-v2.spec.js` now asserts the faded look (opacity 0.45, not-allowed).
Pills (`.opts button`) have no `:disabled` style, so a Personality toggle past the 4-pick limit looked pressable.

- Add next to the `.opts` rules: `.opts button:disabled{opacity:.45; cursor:not-allowed}`
- Then delete from `commons/pets/pets.css`: `.pttog:disabled{…}` and its comment.
- Check: design-guard (it flags a copied rule body: remove the pets.css rule in the same change).
