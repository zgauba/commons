# LGT — light mode (RBR stage 2)

Status: **plan only, 2026-12-27.** Zeeshan agreed the planning; building needs his own go. No contract yet: each slice gets
its own `LGT-<x>-contract.md` from the rows in §7 once §9 is answered.
Scope source: ROADMAP, RBR "Stage 2, light mode". Order there: after the R8 work, before the Community map (CMP-b / c / d).
Tier: cross-layer (every page's head and every colour), app only. Manifest: LAST VERIFIED 2026-12-27, fresh.

## 1. What a resident gets

A phone set to light shows Commons in warm sand and white; a phone set to dark shows today's Commons, unchanged. It follows
the phone, including when the phone switches at sunset. English and Arabic, all 29 pages.

**Not in scope:** the new screen layouts and chip shapes in the rebrand mockups (RBR stage 3), new map tiles, emails (already
light and dark), app icons, the link-preview picture (already the light one), any database change.

## 2. The approach

1. **CSS does the switching.** The light colours move from `[data-theme="light"]` to `@media (prefers-color-scheme: light)`.
   No script and no stored choice, so no flash of the wrong colours, and the 404 page (which allows no scripts) works too.
2. **Build it switched off, turn it on last.** Pushing to `main` is live within about a minute, so slices a to c work under
   today's unused `[data-theme="light"]`, which no page sets. Only slice d changes what residents see.
3. **Fix colours in the tokens, not per screen.** Modules already use tokens almost everywhere (§3.3).
4. **Map pins keep one look in both modes.** They sit on satellite pictures, not on the page.
5. **Night events stay dark, daytime events go light** (Q1).

## 3. What the code says today

Checked at `8a492fa`. "Measured" = WCAG contrast calculated from the hex values. Text needs 4.5:1; marks and outlines that
carry meaning need 3:1.

### 3.1 Where dark is fixed

| Place | Today | Change (slice d) |
|---|---|---|
| `<meta name="color-scheme" content="dark">` | All 29 pages, e.g. `commons/events/index.html:9`, `commons/404.html:10` | `light dark` |
| `<meta name="theme-color" content="#141210">` | 28 pages (not the 404), e.g. `commons/index.html:34` | Two tags with `media`, sand and dark |
| `apple-mobile-web-app-status-bar-style` = `black` | 28 pages | Needs an iPhone check (§8) |
| `:root{color-scheme:dark}` | `commons/assets/tokens.css:20` | Dark stays the default; light is set in the media block |
| Manifest `background_color`, `theme_color` | `commons/manifest.webmanifest:9-10` | Leave dark. The manifest is static, so an installed app's opening screen stays dark in light mode |
| Service worker | `commons/sw.js`: no cache, no page, no colour | None. There is no offline page |

`darkreader-lock` stays on every page. It and the dark declaration were added after a browser repainted a green button and its
label vanished (`docs/qa/color-scheme-review-2026-11-05.md`). `light dark` still tells browsers we handle both ourselves.

### 3.2 The light palette is not finished

ROADMAP calls it "contrast-checked". That holds for most of the values it sets, not for the ones it leaves out.

| Token | In light now | Measured on sand / white / inner surface | Verdict |
|---|---|---|---|
| ink, muted, accent, warn | set | lowest is 5.09 (muted, inner surface) | Pass |
| faint `#7a6c50` | set | 4.81 / 5.14 / **4.45** | Just fails on the inner surface; 4.30 on a "yours" slot |
| good `#6fcf8f` | **missing**, inherits dark | **1.79 / 1.91 / 1.65** | Unreadable ("Available", success messages) |
| danger `#ef7b7b` | **missing** | **2.52 / 2.70 / 2.33** | Fails (errors, Remove, missing pets) |
| info `#58c4d4` | **missing** | **1.92 / 2.05 / 1.77** | Fails as a mark (allergy dot, `admin.css:100`) |
| mine `#8fb4ff` | **missing** | **1.94 / 2.07 / 1.79** | Slot outline hard to see; its chip text passes (8.62) |
| me `#3a86ff` | same on purpose | 3.26 / 3.48 / 3.01 | Pass as a mark. Keep (Zeeshan, 2026-11-11) |

**Starting values that pass** (final shades are settled on screen in slice a):

| Token | Value | Sand / white / inner surface |
|---|---|---|
| good | `#1d7440` | 5.42 / 5.79 / 5.01 |
| danger | `#b3322f` | 5.76 / 6.15 / 5.32 |
| info | `#0f6b7a` | 5.77 / 6.17 / 5.34 |
| mine (white text on it: 6.70) | `#2b57b5` | 6.27 / 6.70 / 5.80 |
| faint | `#736548` | 5.33 / 5.70 / 4.93; 4.77 on a "yours" slot |

Two knock-ons:
- Text on red is a fixed `#2d0808` in four places (`app.css:85, 167, 272`, `home.css:17`). On the darker red it drops to
  **2.97**; white gives 6.15. It becomes a token, `--jc-danger-ink`.
- The pressed "done" button uses ink on faint (`events.css:103`): **2.73 in dark today**, 3.39 in light. Sand on the new faint
  is 5.33. The dark failure exists now; fixing it changes a dark screen slightly.

### 3.3 Colours that bypass the tokens

Code lines only, without comments, `tokens.css` or vendor files:

| Module | Fixed colours that matter | Action |
|---|---|---|
| Events, Bookings, Pets, Cats, Marketplace, Community, Home, Account, Admin, Help, Legal | **0** | None |
| `assets/app.css` | Text on red (3); photo viewer white on black (`:239-258`); dimming behind windows (`:134`); scroll fade masks | Text on red → token; the rest is right in both modes |
| `assets/home.css` | Text on red (1) | → token |
| `assets/nav.js:496` | The ring's two greens | → tokens. The centre dot is **1.79** on sand; the outer dots are 3.19 |
| `assets/map.js:20-25, 91` | Fallbacks that repeat the dark tokens; white edge of the blue dot | None |
| `assets/mapui.css:62` | Pin shadow | None |

So the work is in the shared files. The risk is colour *pairs* that only work in dark, not stray colours in modules.

### 3.4 Event looks: the one thing that would break badly

On an event page the look is set on the same `<html>` element as the theme (`events.js:109`) and comes later in
`tokens.css`, so its colours win.

- **Halloween, Haq al Laila, Holiday Lights** set dark backgrounds but no text colour. In light mode they would get dark text
  on a dark page: **1.06 to 1.07, unreadable**. Their cards on the Events list (`events.js:275`) break the same way.
- **Gathering, Market, Yard Sale** set only an accent. On white those are 2.35, 2.25 and 2.26, so links and labels fail.

Light accents that pass on all three surfaces, with sand text on them: Halloween `#a84f00` (lowest 4.80), Haq al Laila
`#7a5a00` (5.52), Gathering `#a1481c` (5.25), Market `#855a00` (5.25), Yard Sale `#1f5f94` (5.82), Holiday Lights `#7a5600`
(5.75). **Catch:** Market, Haq al Laila and Holiday Lights land close to the light warning amber `#8a5a00`. Slice b compares
them side by side on screen and shifts the look, never the warning.

### 3.5 Maps

- **Tiles:** satellite and OpenStreetMap (`map.js:4-11`) have one version each. OpenStreetMap is already light and shows inside
  dark Commons today. No change, no new provider, no cost.
- **Buttons, popups, name labels** use tokens (`mapui.css`) and follow the mode.
- **Pins would flip.** Rings use the page's text colour (`mapui.css:61`; `jcMapColors().ink` in Bookings, Cats, Pets,
  Community, Events), so white rings would turn near-black on dark satellite pictures. "They're out" and colony pins use the
  page background (`events.css:67`, `cats.css:23`). Fix: pin tokens with today's values in both modes. The mockups keep light
  rings too.
- **The map key** shows pin copies on a card that becomes white. The white ring is **1.00** there (invisible); four other ring
  colours are 1.28 to 2.66. Fix: a thin outline round each sample.
- **Phone switches while a map is open:** pins drawn by script keep the old green until the next redraw. Both greens read on
  the map, so no listener is added.

### 3.6 Pictures, Help, Arabic

- **Front door:** `landing.js:85` names only `jubail-dark.webp`. The light one exists in the private handoff folder (50 KB,
  same size in pixels). Use `<picture>`, so a phone downloads only one.
- **Community colours:** `applyBrandTokens` (`landing.js:49`) writes a community's own colours straight onto the page, on the
  Commons home only, and they would override light. The 2026-11-05 review found no community with any. Not re-checked live;
  slice d checks, and `docs/brand.md` records that a future community needs a light and a dark value.
- **Help:** no page mentions dark or light and none has screenshots. One line is added under "The app"
  (`help/content-start.js:239`, Arabic `:345`).
- **Arabic:** no colour rule depends on direction. Risk is the same as English, so it goes in the same sweeps.

### 3.7 Tests and CI

- **The biggest trap:** Playwright's default is a *light* phone, and no config or test sets otherwise. Without a pin, slice d
  would switch the whole suite to light in one go. Slice a sets `colorScheme: "dark"` in `playwright.config.js`; the shot,
  sweep and smoke configs copy its `use` block.
- **Tests that assert dark and must change in slice d:** `landing.spec.js:306`, `app-manifest.spec.js:62` and `:67`,
  `pets-v2.spec.js:475` (sets `data-theme` itself). Fixed greens in `hdr-lockup.spec.js:21-22` and `hds-landing.spec.js:6`
  stay true on a dark phone.
- **Already there to extend:** accessibility loops (axe, which includes text contrast) in `a11y.spec.js:36` and in the Admin,
  Courts, Community, Pets, Marketplace and Help specs. None runs in light today.
- `design-guard` checks bare elements and copied rules, not raw colours. No gate file needs a change.

## 4. Prior art and screens to match

| Building block | Existing | Decision |
|---|---|---|
| Light palette | `tokens.css:51` | REUSE, completed |
| Following the phone | Commons emails, `prefers-color-scheme` | REUSE the method |
| Pin colours | `.pin`, `jcMapColors` | EXTRACT to pin tokens |
| Text on red | 4 copies of `#2d0808` | EXTRACT to one token |
| Front-door picture | `FRONT` in `landing.js:84` | REUSE, plus a light entry |
| Contrast calculation | Inside `pets-v2.spec.js:460` | EXTRACT to a test helper |
| Screenshots | `/shot` and its sweep | REUSE, plus a light option |

Every light screen matches **its own dark version** in layout; only colours differ. The mockups' light screens are the colour
reference, not a layout reference, because they include stage 3 changes.

## 5. Premortem

| What goes wrong | Mitigation |
|---|---|
| A light page shows unreadable text nobody saw (silent failure, #1) | Contrast test on every token pair, light axe sweep on every module, pictures looked at (rows 1, 3, 4) |
| Half-finished light mode reaches residents (#2) | Nothing visible until slice d (§2) |
| Community colours in the database override light (#2b) | Live check in slice d, rule in `brand.md` |
| Suite silently changes to light and dark goes untested (#2b) | Dark pinned in slice a; light is an added run |
| Browser repaints our colours again, as on 2026-11-05 | `light dark` declared, `darkreader-lock` kept, test kept for both modes |
| Dark changes by accident | Dark values untouched; before and after pictures (row 2) |
| Auth or data access (#6) | Not exposed: no database, sign-in or permission change |
| Cost (#3) | None at run time. CI gets longer (§7) |
| Rollback (#7) | Revert slice d: light is off again and a to c stay harmless |
| Screens drift apart (#8) | Shared tokens only; no module gets its own light rules |

## 6. Slices, in order

One lane, one at a time: they share `tokens.css`. Sizes are changed lines, app plus tests, and are estimates.

| Slice | What | Residents see | Size |
|---|---|---|---|
| **LGT-a** groundwork | Dark pinned in the test config; light palette completed; `--jc-danger-ink`; ring and "done" button on tokens; contrast test | Nothing, except a more readable pressed "done" button | ~150 |
| **LGT-b** events and maps | Pin tokens; map key outlines; night looks as full dark pages; light accents; light event cards | Nothing | ~150 |
| **LGT-c** every screen checked | Light run of the accessibility loops; light option in `/shot`; pictures of every module EN and AR; fixes found; light front-door picture | Nothing | ~200, depends on findings |
| **LGT-d** switch on | Media query; heads of 29 pages; status bar; the asserting tests; Help line; `brand.md`, `design.md`, manifest doc, ROADMAP | **Light mode** | ~180, mostly one repeated head edit |
| LGT-e (only if Q2 = yes) | Light · Dark · Match Phone in My Home → App: a small script in every head, a stored choice, 404 stays on the phone's setting | A setting | ~200 |

CMP-b starts after LGT-d, so new map screens are built and tested in both modes from the start.

## 7. Done when

Rows are split into the slice contracts. Proofs extend an existing loop or sweep (TRIM rule).

| # | Slice | Check | Proof |
|---|---|---|---|
| 1 | a | In both modes every text colour is at least 4.5:1 on page, card and inner surface; text on accent, red and "yours" is at least 4.5:1; marks that carry meaning are at least 3:1 | New `@nobrowser` test that reads `tokens.css`. It must fail on today's light good, danger, info and mine |
| 2 | a, b, c | On a dark phone every screen looks as before, except the pressed "done" button | Existing suite on a pinned dark phone; before and after sweep pictures in the saved review |
| 3 | b | In light, an event page and its list card are readable for all six looks and for plain; night looks behave as answered in Q1 | `looks-pins.spec.js` look tests run in both modes, with axe |
| 4 | c | No serious or critical accessibility finding in light on any screen the current loops cover, EN and AR where they do both; Bookings, Pets, Cats, Marketplace, The Community, Help and Legal each have at least one screen in the light run | Existing axe loops run in both modes |
| 5 | b | Pins keep a light ring in both modes on Events, Bookings, Pets, Cats and The Community; every sample in the map key is visible on its card | Existing pin and key tests run in both modes; pictures |
| 6 | c | Each module's main screens, EN and AR, beside their dark version: same layout, nothing missing or unreadable | Side-by-side pictures in `docs/qa/lgt/`; `/shot sweep` in light |
| 7 | c | The front door shows the light picture on a light phone and the dark one on a dark phone, downloads only one, and nothing jumps | `landing.spec.js` "RBR row 5", both modes |
| 8 | d | All 29 pages follow the phone, declare both modes and keep `darkreader-lock`; the 28 with a bar colour name one for each; no wrong-colour first paint | `landing.spec.js:306` and the `app-manifest.spec.js` page loop, both modes |
| 9 | d | When the phone changes mode with a page open, the page follows without a reload and a half-typed form keeps its text | One case in `account.spec.js` using `emulateMedia` |
| 10 | d | Help pages: "The app" says Commons follows the phone's light or dark setting, EN and AR | `help.spec.js` |
| 11 | d | Zeeshan has seen the light pictures and accepts them before it goes live | HUMAN: his "accept" (Q3) |
| 12 | d | Post-merge: commons.ae follows the phone; the installed app's status bar is readable in both modes | Live screenshots; one check on his iPhone |

**Checks per slice.** Screen-logic tier for all four: full suite in CI, affected specs once locally, `code-reviewer`. No
database or security review: no data, sign-in or permission is touched. Contrast does not depend on the browser engine, so the
light accessibility run is Chromium only; rows 8 and 9 also run on WebKit. Expect about 40 to 60 more Chromium tests; the
extra CI time is not measured and gets read off slice c's run.

## 8. Risks and what is not confirmed

- **iPhone status bar.** Installed Commons uses the `black` style: probably a black strip above a sand page. `default` is the
  likely replacement. I cannot confirm how iOS treats it in dark mode, or whether installed apps pick up a changed tag
  without being re-added. Check the current documentation, then once on the phone.
- **Night event on a light phone:** the page is dark but the browser bar would be sand. `setLook` also has to set the bar
  colour (slice b prepares it, slice d proves it).
- **Installed app's opening screen** stays dark before a light page.
- **Daylight and real tiles.** Tests replace map tiles with stubs, so pins on real satellite pictures need one live look.
- **Colour names in Help or in the app** ("the green pin") were not searched for one by one. Slice c does that.
- **Overlap:** slice d edits the head of `account/index.html`. The password-form fix is in `account.js`, so no clash expected.

## 9. Questions for Zeeshan

**Q1. What should night events look like on a light phone?**
Today Halloween, Haq al Laila and Holiday Lights have their own dark pages. Example: a neighbour with a light phone opens
Halloween from the Events list.
**Recommended:** the event page stays dark, as designed; its card on the list is light with the event's colour on the edge.
Gathering, Market and Yard Sale pages go light. The alternative, a light Halloween page, means designing three new looks and
loses the night feel.

**Q2. Should there be a Light · Dark · Match Phone setting?**
Today there is no setting. The rebrand mockup shows one in My Home → App, not yet approved. Example: someone with a light
phone who prefers Commons dark.
**Recommended:** no, follow the phone only. It is what the ROADMAP says, it needs no script, and most people never change it.
If neighbours ask, LGT-e adds it without redoing the rest.

**Q3. Do you want to see light mode before it goes live?**
Today a change that passes its checks merges and goes live by itself. This one changes every screen for everyone with a light
phone.
**Recommended:** yes. One set of pictures (each module, English and Arabic, light beside dark) at the end of slice c, and
slice d waits for your "accept".

**Q4. Should first-time visitors on a light phone get the light front door?**
Today everyone sees dark, and dark is the look you approved for the first impression. Example: a neighbour opens the WhatsApp
link on a light phone. The link picture is already the light one.
**Recommended:** yes, light from the first screen. The approved mockups include a light front door, and a dark door into a
light app would look like two products.
