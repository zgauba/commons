# HDS — contract: the stacked Commons logo on the signed-out home

Status: agreed 2026-12-22 (Claude; intent check)
No separate plan: one screen, one CSS block, one test. Builds on HDR-b (`docs/plans/HDR-contract.md` row 3, #164).

Zeeshan's words (2026-12-22, with an iPhone screenshot of the signed-out home):
> "The homepage before sign in screenshot is attached... Can we go with the large stacked logo with the sub-line underneath it all center justified below the help and language ? I want the first impression to be better."

Zeeshan on the coordinator's mockup (2026-12-22, claude.ai artifact `MzjfUU1Ru3Bgte47RaznKd`: 88 px ring, 44 px
wordmark, 17 px tagline, all centred):
> "yes mockup is great -- make sure the tiles are in the new order we had approved recently"

Today (his screenshot): top row = small dot ring + "Commons" (left), then the "?" and "ع" round buttons (right); under
them the tagline "Neighborhood software, run by neighbors." right-aligned; then Sign Up / Sign In; then "What you can do
here" tiles.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Help and language stay at the top.** On the signed-out Commons home (`/`), the "?" and language buttons sit in one row at the top of the page, on the end edge (right in English, left in Arabic), above the logo; nothing in the header overlaps or touches | new e2e `hds-landing.spec.js`: bounding boxes of `#jcHelpBtn`, `#langBtn` vs the ring, at 320 / 375 / 430 px, EN + AR | |
| 2 | **A large stacked logo, centred, below them.** Below the "?" / language row: the dot ring (the shared `JC_RING`, viewBox `8.5 8.5 79 79`, never a new copy of the mark) at **88 × 88 px**, with "Commons" (Arabic «كومنز») in the accent green at **44 px** directly under it; ring and wordmark are each centred on the page (centre within 1 px of the header's centre) at 320 / 375 / 430 px, EN + AR; "Commons" is never cut | `hds-landing.spec.js` (sizes, colour, centres, ring above name, `scrollWidth <= clientWidth`); `hdr-lockup.spec.js` "one shared piece" test stays green | |
| 3 | **The sub-line underneath, centred.** The tagline "Neighborhood software, run by neighbors." (Arabic «برمجيات الحي، يديرها الجيران.») sits under "Commons", text-align centre, 17 px, at most 300 px wide, its centre within 1 px of the page centre, at 320 / 375 / 430 px, EN + AR | `hds-landing.spec.js` | |
| 4 | **The first impression keeps Sign Up on the first screen.** At 375 × 667, Sign Up's bottom edge is above 667 px (fully visible without scrolling), EN + AR; at 320 × 568 too | `hds-landing.spec.js` | |
| 5 | **A test that fails on the old layout.** The new spec's centring and size assertions fail against `origin/main` (ring 36 px, tagline right-aligned) | run `hds-landing.spec.js` once with the HDS CSS block removed (or on `origin/main`) → fails; with it → passes; recorded in the review note | |
| 6 | **The other picker states get the same hero; everything else keeps the HDR-b lockup.** The picker page is also shown signed in but not yet a member ("Finish joining", `landing.js` `authStatus === "not_member"`) and when the sign-in state can't be read (network failure fallback): both show the same stacked hero as signed out. In the "Finish joining" state, at 320 / 375 / 430 px, EN + AR, the "Finish joining" link, ? and language sit in one row on the end edge above the ring, none overlapping, the ring is 88 px and centred, nothing overflows sideways. The signed-in hub header (ring 36, "Commons" 21 px over the place, home line under the icons on the end edge, one row) and every other page's top bar are unchanged | new `hds-landing.spec.js` "Finish joining" case (jc_me_get → NOT_MEMBER); the network-failure fallback is the same `#picker` DOM, so the same CSS applies (no separate test);  existing `hdr-lockup.spec.js`, `landing.spec.js`, `hlf-help.spec.js`, `home.spec.js`, `home-v2.spec.js` pass in CI; the only edited assertion is `hlf-help.spec.js` "headers with the ? fit on one line", whose **signed-out** half asserted a one-row header — that half now asserts the new layout's rule (actions row at the top, nothing overflows sideways, ? and language unchanged in size) | |
| 7 | **Looks right, EN and AR.** Screenshots of the signed-out home at 320 / 375 / 430 px, EN + AR, before (origin/main) and after, looked at; no bare-element restyle; design-guard baseline does not grow | `docs/qa/hds/hds-{before,after}-{320,375,430}-{en,ar}.png`, reviewed in `docs/qa/hds-review-2026-12-22.md`; CI `design-guard` | |
| 8 | **Help pages.** commons/help checked for any description of the signed-out home's header (EN + AR); updated if one describes it | grep of `commons/help` recorded in the review note (finding: "the language button at the top right of every page" stays true; no text describes the logo or tagline) | |
| 9 | **Decision recorded.** `docs/plans/ROADMAP.md` has an HDS line with Zeeshan's 2026-12-22 words; `docs/design.md` "Header lockup" names the signed-out hero variant | diff | |
| 10 | **The signed-out tiles take the approved order.** "What you can do here" on the signed-out page lists Events, Bookings, Marketplace, Borrow, Pets, Cats, The Community — the hub's Explore order approved in HDR (`docs/plans/HDR-contract.md` row 7) — with no Organizer tile, EN + AR; Help pages checked for any description of the signed-out tile order (EN + AR) | `hds-landing.spec.js` "row 10" (exact `data-tile` order; fails on the old order `events, bookings, pets, cats, community, marketplace, borrow`, run recorded in the review note); `landing.spec.js` signed-out order assertions updated to the new order; grep of `commons/help` recorded in the review note | |

Decided (Claude): **size** — ring 88 px, "Commons" 44 px, tagline 17 px (re-agreed above; first agreed 40 / 15). At 375 × 667 this puts the logo block at
≈ 70–230 px and Sign Up's bottom near 330 px, so it reads as a hero and Sign Up is on the first screen even with Safari's
bars (≈ 550 px visible). 88 px ≈ 2.4 × the 36 px header ring; "Commons" at 44 px is ≈ 205 px wide, fits 320 px phones.
Re-agreed 2026-12-22: #10 added on Zeeshan's word above ("make sure the tiles are in the new order"): the one
`landing.js` line that draws the signed-out tiles is edited directly (no other lane edits `landing.js` since #166 merged).
Re-agreed 2026-12-22 (Zeeshan, mockup approved): #2, #3: the sizes follow the coordinator's mockup shown to Zeeshan (claude.ai artifact
`MzjfUU1Ru3Bgte47RaznKd`): "Commons" **44 px** (was 40 px), the tagline **17 px** and at most **300 px** wide (was
15 px, full width), 10 px between ring, name and tagline. Row 2's check now reads 44 px; row 3 adds "17 px, at most 300 px
wide"; row 4's Sign Up bound is unchanged. Proofs unchanged (`hds-landing.spec.js` asserts the new values).

Decided (Claude): **how** — a CSS block in `commons/assets/home.css` keyed on the picker being shown
(`header:has(~ #picker:not([hidden]))`), restacking the existing lockup markup. The layout change touches no line of `nav.js` / `landing.js`; the only `landing.js` edit is row 10's tile order (one line, edited directly: no other lane edits it since #166 merged), so there are no shared-changes entries. Browsers without `:has` (iOS < 15.4) keep
today's HDR-b header. The key is the picker page, not "signed out": the signed-in not-member state ("Finish joining") and the network-failure fallback show the same picker page (Sign Up / Sign In, tiles, communities), so they get the same hero, by decision — it is the same first-impression page. The hub never shows `#picker`, so it keeps HDR-b.
Decided (Claude): the signed-out lockup has no place line (HDR-b: "Commons" alone), so the stack is ring + "Commons" +
tagline.
