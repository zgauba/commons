# FRM-d — changes to existing lines in protected files (for Zeeshan's review, applied at integration)

FRM-d adds everything else inside its own blocks: `/* === FRM-d (Start Here cards) additions === */` in
`commons/assets/landing.js` (after the NTB block) and an `FRM-d` block in each object of
`commons/assets/strings/frm.js`. Only the two lines below change existing code.

**Status (build lane, 2026-12-23): S1 and S2 are not needed and are withdrawn.** The build hooks in from inside the
FRM-d block instead, by wrapping the two functions after their definitions (HDR-b's pattern in the same file), so no
existing line in `landing.js` changes and the branch works before integration:
`ahsCard = function(card){ frmdCards(card); frmdAhsCard(card); }` (S1's place: right after the to-dos, before the
notifications card) and a `fyCardHtml` wrapper that, for a card with `c.frmd` only, adds `class="fynews"` to the `<li>`,
`data-frmd` to the link and the Dismiss button after it (S2's output). Proof: `fym.spec.js` FRM-d cases (rows 1, 3, 5);
NTB / INB cards unchanged (`ntb-card.spec.js`, `inb.spec.js`). Optional tidy-up at integration, Zeeshan's call: replace
the two wrappers with S1 and S2 as written below (same output), then delete the wrappers.

`commons/home/home.js` (row 10) and the spec files are not protected; they are changed in place in the PR.

## S1 — `commons/assets/landing.js`, `forYouCards`: add the Start Here cards before the notifications card
Before:
```js
  ahsCard(card);   /* AHS: install / turn on notifications, after the to-dos, before deadlines */
```
After:
```js
  frmdCards(card);   /* FRM-d: Start Here cards (pin, See What's On), after the to-dos */
  ahsCard(card);   /* AHS: install / turn on notifications, after the to-dos, before deadlines */
```
Why: contract row 5 (order). Proof: `fym.spec.js` order case; existing For You specs unchanged (row 4).

## S2 — `commons/assets/landing.js`, `fyCardHtml`: a Start Here card gets its Dismiss beside the link
Before:
```js
  return '<li' + (c.inb || c.ntb ? ' class="fynews"' : '') + '><a class="fy' + (c.cls ? " " + c.cls : "") + '" href="' + esc(c.href) + '">' +
```
and
```js
    FY_CHEV + '</a>' + (c.inb ? inbSeenHtml(c) : c.ntb ? ntbDismissHtml(c.ntb) : '') + '</li>';
```
After:
```js
  return '<li' + (c.inb || c.ntb || c.frmd ? ' class="fynews"' : '') + '><a class="fy' + (c.cls ? " " + c.cls : "") + '"' + (c.frmd ? ' data-frmd="' + esc(c.frmd) + '"' : '') + ' href="' + esc(c.href) + '">' +
```
and
```js
    FY_CHEV + '</a>' + (c.inb ? inbSeenHtml(c) : c.ntb ? ntbDismissHtml(c.ntb) : c.frmd ? frmdDismissHtml(c.frmd) : '') + '</li>';
```
Why: contract rows 1–3 (Dismiss beside the link; tap marks done). Proof: `fym.spec.js` Start Here cases; NTB and INB
cards unchanged (`ntb-card.spec.js`, `inb.spec.js`).
