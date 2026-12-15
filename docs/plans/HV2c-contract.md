# HV2c — contract (Commons home v2: the signed-in hub rebuilt)
Status: agreed 2026-12-15 (Claude; intent check below)
Plan: `docs/plans/HV2-plan.md` (decisions H1–H8 and A6; §3 screens and copy; §4.4 client rules; §6 rows 7–18; Q2, Q3
defaults). Server side: HV2a (`jc_home_for_me`, live 2026-12-15). Cats volunteers' Reports tab: HV2b (#67).
Screens to match: the HV2 mockup (`feat/hv2-mockup`, `docs/design/mockups/home-v2/index.html`, settings Bar **A**,
Tiles **Description**) and the Marketplace mockup's Commons-home "For you" preview (`feat/mk-mockup`).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A signed-in hub visit makes exactly 3 reads (`jc_config_get`, `jc_me_get`, `jc_home_for_me`) plus `jc_hit`: no `jc_pets_alerts`, `jc_market_for_me` or `jc_events_list` call. When every relevant switch is off (Events, Bookings, Pets, Marketplace, Borrow, and Cats for someone without a Cats role), there is **no** `jc_home_for_me` call and the friendly empty card shows. | `home-v2.spec.js` call log (two cases) | |
| 2 | With every kind of card present, For You shows **exactly 4** cards in the order missing → to-do → deadline → booking (H5, Q2), each a link to the screen that resolves it (hrefs asserted: `pets/?pet=<id>`, `cats/?tab=reports`, `marketplace/?tab=mine`, `events/?id=<id>`, `bookings/?tab=mine`). Within a kind, cards coalesce ("2 missing pets" → `pets/`). | `home-v2.spec.js` | |
| 3 | An empty answer shows the friendly card ("Nothing needs you right now."), with the Cats-team wording when the person has a Cats role and the Marketplace wording while Marketplace or Borrow is on. A failed read, or a non-empty `failed`, shows "Couldn't load your updates." with **Try Again**, and **never** the empty card; Try Again reads once more and then shows the answer. | `home-v2.spec.js` (empty ×3 wordings, read fails, `failed: ["event"]`, Try Again) | |
| 4 | Marketplace (H6): seller check-ins and ended listings coalesce into one card → `marketplace/?tab=mine`; lender's requests to answer → a to-do card; a loan due tomorrow and an overdue loan → deadline cards; a loan due in 3 days → no card; both switches off → no Marketplace card; MK's interim notice on the hub (`#hubMk-*`) is gone. | `home-v2.spec.js` | |
| 5 | The stray-reports to-do shows for a Cats coordinator, a Cats volunteer and a community admin while Cats is on, not for a resident; it opens `cats/?tab=reports` (H3). | `home-v2.spec.js` (stub answers by role, as the server does) | |
| 6 | Explore tiles: 2 columns; each tile shows the section's name (a renamed section shows its own name) and a fixed line, no counts (H2); Marketplace and Borrow are separate tiles, each only while its switch is on (A6); Cats only while on; Events, Bookings, Pets and The Community show a "Coming Soon" chip and aren't links while off (Q3). | `home-v2.spec.js` + `section-names.spec.js` (updated selectors) | |
| 7 | What You Can Do Here is always shown below the tiles (H4), one row per tile shown, plus the "Make the bottom bar yours in My Home → Account" line; the Marketplace and Borrow rows read the positive copy (H7) and nothing on the hub says "isn't part of the deal". | `home-v2.spec.js` text asserts | |
| 8 | Bottom bar unchanged (H1): `shell.spec.js` passes untouched; no fixed Commons icon. | `shell.spec.js` (no edits) | |
| 9 | Kept behaviour: new-role notices, broadcast, start page, config-failure bar and the signed-out picker still work; Back to the hub from another page (bfcache) reads For You again. | `landing.spec.js`, `role-notice.spec.js` (updated selectors only), `home-v2.spec.js` pageshow case | |
| 10 | EN + AR: every new key has its Arabic twin in `strings/hv2.js`; in Arabic the layout mirrors (chevrons flipped). | `strings-parity.spec.js`; `home-v2.spec.js` AR case (chevron transform); AR screenshot | |
| 11 | Accessibility: cards and tiles are links with names, headings are `h2.group`, cards and tiles are at least 44 px tall, axe finds nothing on the hub. | `a11y.spec.js` (hub case with For You full) | |
| 12 | Visual: screenshots side by side with the mockup (EN / AR, resident / organizer, For You full / empty) and the signed-out picker before / after `index.html` loads `app.css`; a UI review saved in `docs/qa/`. | `docs/qa/hv2c/` screenshots + `docs/qa/hv2c-review-2026-12-15.md` | |
| 13 | Post-merge live (Zeeshan's "ensure things are turned on with sample data in e2e community so I can see and test", 2026-12-15): on commons.ae (`?community=e2e`) the sample account's hub shows For You with the e2e sample data, Explore tiles and What You Can Do Here. | a commons.ae screenshot of the e2e hub (coordinator or Zeeshan) | |

Decided (Claude): the hub's own CSS moves from the inline `<style>` to the new `commons/assets/home.css` (plan §3.3); the
signed-out picker's rules move with it unchanged, so `design-guard` sees one file.
Decided (Claude): the "Cats-team" empty wording (H5, plan §3.4 "organizer / Cats-team variant") shows when the answer
has a `cat_reports` section (a Cats role with Cats on): that is the only to-do the hub has today. Organizer to-dos for
other queues are out of scope (plan §1 "Out").
Decided (Claude): the event card links to `events/?id=<id>` (the event's own page, where Sign Up is); the plan's
`&tab=mine` would open My Sign-ups, which can't hold an event the home hasn't joined.
Decided (Claude): the protected-file deletions S1 (`hub_pets_*`, `hub_hello` in `strings.js`) and S2 (`hub_mk_note_*`
in `strings/mk.js`) are left for integration: the keys are unused after this PR, and leaving them breaks nothing.
