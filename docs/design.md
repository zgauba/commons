# Commons design system

**Read this before building or restyling any Commons screen.** `/plan-change` Step 1b starts here; `/ship-pr` reviews
visible changes against it. Written 2026-11-19 (DS-2, `docs/plans/DS-design-system.md`) after Cats shipped looking
unlike Pets (`docs/qa/cats-design-review-2026-11-19.md`).

- **Brand** (palette, names, voice) lives in `docs/brand.md`; this file is how screens are *built*.
- **Tokens:** `commons/assets/tokens.css`. **Shared styles:** `commons/assets/app.css` (+ `mapui.css`, `tabbar.css`,
  `slots.css`). **Shared markup:** `commons/assets/*.js` as `jcXxxHtml` (returns markup) + `jcXxxWire` (adds events).
- **Reference screenshots:** `docs/design/` (iPhone 13, stubbed backend, taken with `/shot`). Re-take when the
  reference screen changes.

## How to read an entry

Every component uses the same fields (shape borrowed from shadcn-html's per-component spec):

| Field | Means |
|---|---|
| **Status** | **Shared** = one copy in `assets/`, use it · **Module-only** = lives in one module; on the 2nd use, promote it (§10) · **Gap** = no shared version yet; scheduled in DS-3 |
| **Native basis** | The HTML element it is built on |
| **Markup** | The shared function and/or the class structure |
| **Variants / states** | Allowed variants; nothing else |
| **Accessibility** | Roles, labels, keyboard, focus, Arabic |
| **Wiring** | What the page calls after setting `innerHTML` |
| **Use / Don't** | When it's the right piece; the drift it prevents (D-numbers = Cats review findings) |
| **Reference** | Screenshot in `docs/design/` |

---

## 1. Foundations

| Rule | Detail |
|---|---|
| Tokens only | Colours via `var(--jc-*)`, never raw hex in module CSS (text on red is `--jc-danger-ink`) |
| Four signals are reserved | `--jc-good` available/done · `--jc-warn` heads-up/due · `--jc-danger` alert/missing · `--jc-info` informational. Never decorative; never overridden by a community or event look |
| Colour is never the only signal | A state always says it in words too (slots, care status, Missing) |
| Logical properties only | `margin-inline`, `padding-inline`, `inset-inline`, `text-align:start`; Arabic mirrors from `dir`. Exception: map controls (Leaflet zoom is physically top-left) |
| Mirrored icons | Back, chevrons, prev/next: `transform:scaleX(-1)` under `[dir=rtl]` |
| User-typed text | `dir="auto"` (keeps Latin letters in order) **plus** `text-align:right` under `html[dir=rtl]` so it lines up with the Arabic: card and hero names, `dl.facts dd` (`app.css`, DS-3b; `design/pet-stray-ar.jpg`). `.care .note` and `.jcpage .desc` too (DS-4a). Inside a joined value (`A · B`), wrap the typed part in U+2068 … U+2069 so a Latin source in an Arabic line keeps its order (Cats facts) |
| Button labels are Title Case | Every `<button>`, `.btn`, `.mini` and choice-button label in English: "Add a Cat", "Cancel Booking", "Something's Wrong". Lowercase only a/an/the/and/or/nor/but/of/to/in/on/at/for/by/as/with/from/per/via/vs after the first word. Text links stay sentence case ("Have an organizer code?"). Arabic has no case. Enforced by `tests/e2e/specs/button-case.spec.js` (Zeeshan, Home UI review 2026-11-25) |
| Button labels are one line | A label never takes a second line, in English or Arabic, down to a 320px phone (Zeeshan, 2026-12-28). Buttons side by side that don't fit go one under the other. Too long → shorten the words first, then the row's layout; never let it wrap. On a button with a name and a detail under it (settings rows, cards) the name is one line and the detail, in a `small`, may wrap. Only a label holding something a person typed (a pet's name) may end in "…". Enforced by `tests/e2e/specs/button-case.spec.js` and `section-names.spec.js` |
| Type scale | `h1` 22px/800 · `h2.group` 12.5px caps muted · body 15px · `.meta` 12.5–13px muted · `.help` 12.5px faint |
| Inputs ≥ 16px text | iOS zooms on focus below 16px |
| Touch targets | ≥ 44px for anything primary; `.mini` 36px, inside cards only |
| Spacing | **12px between every block** (page shell) · 8px between buttons in a `.row` · 6px between pills. Nothing touches |
| Radius | `--jc-radius` 14px panels/cards · 10px fields and `.btn` · 8px `.mini` · pill for chips/choices |
| Focus | One ring everywhere (`app.css`): 2px accent, 2px offset. Never removed |
| Desktop | All ≥ 900px rules in one `@media` block in `app.css`: `.jcgrid` card columns, `.jcsplit` list + map. Phones unchanged |

### Light and dark
Commons follows the phone; Light · Dark · Match Phone in My Home → App (and on the last sign-up step) overrides it, per device.
- `commons/assets/theme.js` decides before the first paint and sets `data-theme="light"`; dark is the plain `:root`. The colours are in `tokens.css`, nowhere else (`404.html` repeats the few it needs, used only when `theme.js` doesn't run).
- Build every screen from the `--jc-*` tokens and look at it in both. The scans run in both (`tests/e2e/specs/axe.js`); the suite's phones are set to dark.
- Night events (Halloween, Haq al Laila, Holiday Lights) are dark pages in both; in light their cards on the Events list have a soft wash of their own colour (`--jc-wash`, LNC), background only: labels keep the plain card base. Map pins look the same in both.
- To turn light mode off for everyone: revert zgauba/commons#245. `JC_THEME_ON = false` in `theme.js` alone leaves the 404 page, Help and the tests on light.

### The three looks (never mixed up)

| Look | Class | Tappable? | For |
|---|---|---|---|
| **Chip** | `.chip` (`.miss` red · `.warn`, `.draft` amber · `.good` green) | **Never** | A label: status, "Your booking", "Wanderer", "Private location", Coming Soon, "On the map" (My Home: at the end of the name's line, under it when both don't fit), an event's status in Organizer Tools (under its line: Live green, Sign-ups open, Ended and Closed grey, Sign-ups paused, Coming Soon and Draft amber; RB3-i). One shape everywhere (RB3-a, 2026-12-28): 12px bold, padding 3px 9px, 1px edge, a full pill on one line and a rounded box when a long one has to wrap. Neutral = grey words, grey outline. A coloured one = its word on a soft tint: set `--chip` to the signal and `app.css` mixes 12% of it with the card. **Never a solid block, never see-through** (over an inner surface the words would fall under 4.5:1). Court slots (`slots.css`): the edge is the full colour, at least 3:1 on the row and on the label, because the row has the same tint |
| **Choice** | `.opts button` / `.filters button` with `aria-pressed` | Yes: pick one | Short fixed choice lists, filters |
| **Action** | `.btn` / `.btn.ghost` / `.mini`; `.wide` makes a `.btn` as wide as the page (a page's main step, or Report a Stray Cat under the cats; `app.css`, RB3-g); `.btn.quiet` (underlined muted text, 44px, no fill or outline) for a rare action at the end of a page or under a choice, e.g. Report This Listing, My Village Isn't Listed (Your Home) | Yes: does something | Save, Edit, Log, Report |

### Choosing a control for a choice

Basis: Apple's guidelines cap a segmented control at about 5 options on iPhone (slower to scan beyond that); NN/g:
show options openly when few, use a dropdown to save space when many; Baymard: don't fixate on an exact count.

| Use | When |
|---|---|
| **Pills** (`.opts`) | **≤ 5 options**, the list is **fixed in code**, and they fit in **2 rows** at phone width |
| **Dropdown** (`select`) | **≥ 6 options**, **or** the list comes from data and can grow (areas, stations, cats), whatever its size today |
| **Search** (`jcSearchHtml`) | A data list likely to pass ~15 items |
| **Checkbox** | Yes/no that is genuinely independent (not one of a set) |
| **Multi-pick toggles** (`.opts` › `button.pttog[aria-pressed]`) | A set of independent badges picked together, each with an emoji + label (Pets Good to know, Personality — PV2c, 2026-12-14). Each tap toggles one; a cap (Personality: 4) disables the rest and a status line says why. The emoji is `aria-hidden`; labels are Title Case (they are buttons). Shown on a page as `.chip` (Good to know: `.chip.warn`), never tappable |
| **Pills, "No" or several** (`.opts` › `button[aria-pressed]`) | A plain "No" with 2–4 choices that can combine (feedback form: No · Email · WhatsApp, FCB 2026-12-25). Each choice toggles; "No" clears them, and turning the last one off goes back to "No". A `.help` line under the pills says several can be tapped |

Cats today: sex (3), life stage (4), ear tip (3), sterilisation (3) → pills · TNVR stage (6), status (8) → dropdown.

---

## 2. Page frame

### Page shell (12px rhythm)
| | |
|---|---|
| Status | **Shared** (`app.css`, DS-3b) — opt in with `<main class="jcpage">`; `.jcstack` for a wrapper of its own |
| Native basis | `main`, `#view`, `[role=tabpanel]` |
| Markup | Flex columns, `gap:12px`; direct children carry no vertical margins. Used by Pets, Courts, Cats |
| Accessibility | — |
| Wiring | — |
| Use / Don't | Every module page. Don't space blocks with margins |
| Reference | `design/pets-list.jpg` |

### Top bar (back, help, language)
| | |
|---|---|
| Status | **Shared** |
| Native basis | `a` (back, home), `button` (help, language) |
| Markup | `jcShell(me, cfg)`, `jcBack(target, labelKey)`, `jcHelp(key)` (`assets/nav.js`); `.topbar`, `.lang`, `.help-btn`. The lockup is `a.home > .lockup`, drawn by `jcLockup(cfg, id)` (HDR-b); see "Header lockup" below |
| Variants / states | Back present on any page below a module's list |
| Accessibility | Back has a label from `labelKey`; mirrored in Arabic. Help: `aria-haspopup="dialog"`, opens `dialog.sheet` |
| Wiring | Called once per page by the shell |
| Scrolled (PIN, 2027-01-01) | The top bar scrolls away. One slim row (at most 54px) stays, never two: the tab row, with Back at its start on an inner page; without tabs, `#jcPin` = Back + the page's `h1` on one line. Drawn by `jcPinUpdate` in `assets/nav.js`, nothing to call. It is for touch and mouse: its Back is `aria-hidden` and presses the real one. It steps aside while someone types on a touch screen. Help has its own sticky bar |
| Use / Don't | Back left of the logo. Never a "‹ Events" text line. Never pin a second row, and never put anything over z-index 1001 but a full-screen map (1100) or a `dialog` |

### Header lockup (ring · Commons · place)
| | |
|---|---|
| Status | **Shared** (HDR-b, 2026-12-21; mockup board "Final: 36 px, home line under the icons") |
| Native basis | `a.home`; on the Commons home `.brandrow` with the `h1#brand` as the "Commons" line |
| Markup | An empty `.lockup` element in the page (`<span id="homeLink" class="lockup">` in `.topbar a.home`, or `.brandrow.lockup[data-lockup="h1"]` on the Commons home). `jcLockup(cfg, id, opts)` in `assets/nav.js` fills it: the 36 px ring (`JC_RING`, viewBox `8.5 8.5 79 79`, the one copy of the mark in the app), then `.lk-name > .lk-brand + .lk-place`. `.lk-brand` holds the drawn name (`JC_WORDMARK`, `svg.lk-word`, RBR 2026-12-25) and the same name as `.sr-only` text. A page calls `jcLockup(cfg, id)` where it used to write the name; Help and legal call `jcLockup(null, null)` |
| Variants / states | "Commons" (Arabic «كومنز») drawn in `--jc-wordmark`, **always green, ring included, on event pages with a look too** (Zeeshan 2026-12-28; a look never sets `--jc-wordmark` or `--jc-mark-*`), in a 21 px line (14.5 px tall in English, 21 px in Arabic), over the place in ink, 13 px. The place comes from the community's `brand.place.{en,ar}` (set by migration, like the name; **a new community's setup migration must set it**); Arabic falls back to English. It shrinks to an 11 px floor, then "…", never a second line. No place, or no community known: "Commons" alone. A failed config read shows the last place this browser saw for that community (`localStorage jc_place`). The name block is never taller than the ring |
| Accessibility | The ring and the drawn name are decorative (`aria-hidden`); the link's name is its hidden text, read once. The place is written with `textContent`, never `innerHTML` (it is database text) |
| Wiring | `nav.js` builds it as the file loads and redraws it on `DOMContentLoaded` if the page has not; `ResizeObserver` refits the place when the bar's width changes (the bell appearing) |
| Use / Don't | Never copy the mark SVG into a page; never put the place in the h1. On the Commons home the home line ("Villa 12 · Ain Al Maha") sits under the bell · ? · language row on its end edge (`.hdr-side`), not under the name. Reference: `docs/qa/hdr/`. **Signed-out hero (HDS, 2026-12-22):** on the Commons home's picker page (signed out, "Finish joining", network fallback) the same markup is restacked by `home.css` (HDS block, keyed on `#picker` being shown): ? · language row on the end edge on top, then the ring at 88 px over the drawn name (32 px tall in English, 52 px in Arabic), then the tagline at 21 px, weight 800, in ink (at most 300 px wide), all centred. Never on any other page; reference `docs/qa/rbr/`. Below it (RBR): `.fdlist`, the two-column list of sections, and `.clist`, a card per community with its picture strip (`FRONT` in `landing.js`, by community id; no entry = no strip) |

### Module heading icon
| | |
|---|---|
| Status | **Shared** (HDR-b) |
| Native basis | `h1` |
| Markup | `jcModHead(key, title)` (`assets/nav.js`): `h1.modh` holding `jcIcon(key, 20)` (`.hdico`, accent green, `aria-hidden`) before the title |
| Use / Don't | The main heading of a module's own page only (Events, Bookings, Pets, Community Cats, The Community, Marketplace incl. Borrow). Detail pages, forms, Organizer Tools and My Home keep a plain `h1`. The h1's text is unchanged |

### Page title
| | |
|---|---|
| Status | **Shared** |
| Native basis | `h1` |
| Markup | `h1` + optional `p.sub`. With an Admin button: `.evtop > .evtitle > h1 + a.adminbtn` |
| Accessibility | One `h1` per screen; it's where `jcFocusKeep` lands after a redraw |
| Use / Don't | A page about one thing with a photo uses the **hero header** (§4) instead |

### Step bar
| | |
|---|---|
| Status | **Shared** (`jcStepBar(n, t)` in `assets/api.js`, `.stepbar` in `app.css`; RB3-h2, 2026-12-30) |
| Native basis | `div` of `i` parts |
| Markup | Right after the step line, from the same two numbers: `p.sub` "Step 2 of 4" + `jcStepBar(2, 4)` |
| Variants / states | One part per step, 4px high: filled in accent up to and including this step, the rest in the line colour. As many parts as the line says (3 when a step is skipped) |
| Accessibility | `aria-hidden`: the line says the same in words. Fills from the right in Arabic by itself |
| Use / Don't | Sign-up only: Create Your Account, Your Home or the invite question, Pin Your Home, Stay in the loop. Never without its step line; a screen that isn't a counted step (the community code, Sign In, moving a pin, Fix Your House Details) has neither |
| Reference | `docs/qa/rb3-h2/` |

### Sub-tabs
| | |
|---|---|
| Status | **Shared** |
| Native basis | `button` in a `div` |
| Markup | `jcTabsHtml(prefix, keys, selected, labelOf, name, panelId)`; content wrapper gets `jcTabPanel(prefix, selected, panelId)`; `.subtabs` |
| Variants / states | `aria-selected="true"` = accent underline. A row too wide scrolls sideways: a fade at the edge and a thin bar under it (`.tabscroll`) show there is more. The row stays at the top of a scrolled page (`.pinrow`, see Top bar); a tab chosen from there opens at its top |
| Accessibility | `role=tablist` (labelled), `role=tab` + `aria-controls`, `role=tabpanel` + `aria-labelledby`. ←/→ (mirrored in Arabic), Home/End; roving tabindex; focus returns to the tab after redraw |
| Wiring | `jcTabsWire(prefix, keys, pick)` after `innerHTML` |
| Use / Don't | Sections of one page. **Never a heading inside a tab that repeats its name (D1)**; use `h2.group`. **One sanctioned exception:** the Events page's Sign Up tab is filled (accent) while the household hasn't signed up (`.subtabs button.cta`), and plain once it's in. Testers missed Sign Up as a plain tab (Zee, kept in the Events UI review 2026-11-21); don't flag it or copy it elsewhere |
| Reference | `design/pets-list.jpg`, `design/pet-stray.jpg` |

### Group label
| | |
|---|---|
| Status | **Shared** |
| Native basis | `h2` |
| Markup | `h2.group` |
| Accessibility | Real heading: screen-reader users jump between sections |
| Use / Don't | Sections inside a page or tab ("MISSING NOW", "CARE RECORD", "SIGHTINGS") |
| Reference | `design/pet-stray.jpg` |

### Message line
| | |
|---|---|
| Status | **Shared** |
| Native basis | `p` |
| Markup | `jcMsgBox()` under the title; `.msg.err` / `.msg.ok` |
| Variants / states | Error (red border) · OK (green border) · hidden |
| Accessibility | `jcSay` scrolls it into view after a write |
| Wiring | `jcShowErr(code)`, `jcShowErrFor(prefix, code)`, `jcShowOk(text)`; in-flight button: `jcBusy(id, on)` ("Working…" + disabled) |
| Use / Don't | One per screen. Errors by code, worded in `strings.js`. Don't add ad-hoc alert boxes |
| Spacing | Never touches its neighbours (Events UI review E1, 2026-11-25): the 12px stack on `main.jcpage`; elsewhere (Events, Organizer Tools, My Home, Account) a 12px block margin in `app.css`. No per-page fixes |

### Bottom tab bar · footer · banner
| | |
|---|---|
| Status | **Shared** |
| Markup | `jcTabBar(root, active, cfg)` (`nav.js`), `jcFooter(root)` (`api.js`), `jcBanner(cfg)` (`nav.js`); `tabbar.css`, `.bcast` |
| Accessibility | Active tab `aria-current="page"`; every label is one line and shown whole. Names that don't all fit get smaller text across the bar (`.tabbar.tight`, set by `nav.js`); "…" only if a phone's own font is still too wide. The Community's button says "Community"; its page and tile keep "The Community" (OLB, 2026-12-28) |
| Use / Don't | Every page. Never a page-specific nav bar |
| Choosing (HDR-c) | Everyone chooses up to 4 buttons; **only My Home is always in the bar**. Organizer is an ordinary choosable button (`JC_DEST.admin`, offered to organizers only): in an organizer's default bar as the last chosen one; a bar saved before HDR-c (no `hdr: 1` in `prefs.shell`) keeps it before My Home. Settings → bottom bar lists it like any row |

---

## 3. Lists and cards

### Photo card grid
| | |
|---|---|
| Status | **Shared** (`app.css` + `jcCardHtml(o)` in `assets/blocks.js`, DS-3b) |
| Native basis | `ul > li > button` |
| Markup | `ul.ptgrid` of `jcCardHtml({ missing, liAttrs, btnAttrs, photoHtml, name, nameChipHtml, linesHtml })`: photo tile (`jcPetPhotoHtml(p, 34, "tile")`) + `.ptbody` (`b` name, lines from `jcMetaHtml(text, cls, auto)`, a `.head` chip row) |
| Variants / states | 2 columns (default) · `.ptgrid.wide`: 1 column, 104 px photo beside text, for urgent items and for every Marketplace and Borrow list · `li.missing`: red 2px border · **A missing pet** (`card()` in `pets.js`, RB3-f): the soft Missing label beside the name (`nameChipHtml`; under a name too long to share the line); then kind, breed and home on one line of text; then "Last seen: …" in the normal text colour (`.lastseen`); then the other labels. Under Missing Now the photo is set in 12 px from the card's edge (`#ptMissing`) · **A listing** (`card()` in `marketplace.js`, RB3-e): name; then the price in bold (`.price`), or a label in its place: green `.chip.good` **Free** or **Available**, plain `.chip` **Lent** or off the board; then category · village; then how fresh it is. On My Listings the last line says where it stands, amber (`.seenout`) when the owner is needed, and no status is said twice |
| Accessibility | The whole card is one button; name is its first text; name `dir="auto"` |
| Wiring | Page binds click → open the item |
| Use / Don't | Any list of things with photos (pets, cats, listings). **Not** a 44px-thumbnail row list (D2) |
| Reference | `design/pets-list.jpg` |

### List cards
| | |
|---|---|
| Status | **Shared** (`app.css`, DS-3b). Organizer Tools still has its own copies (`.sulist`, `.fblist`, `.mnlist`) — shrink when next touched |
| Native basis | `ul > li` |
| Markup | `ul.bklist > li`: optional `.meta` line, body, `.acts` row at the foot. A dated list: `jcEntriesHtml` (§4) |
| Variants / states | `li.missing` red border · **A place in Bookings** (`.bkcard`, RB3-d): name (Admin at its end), kind and hours, then distance · village · note; a green **Times** with an arrow at the end, its button stretched over the card (`.tapcard` › `.cardtap`, shared with Events), so a tap anywhere opens the day. A place you can't book has no Times and doesn't open · **A free slot**: Book is a `.mini` outlined in accent, 44px, at the end of the time's line |
| Use / Don't | Text entries without photos: sightings, activity, reports, bookings |
| Reference | `design/pet-sightings.jpg` |

### Commons home: For You card · Explore tile · explainer
| | |
|---|---|
| Status | **Page-only** (`assets/home.css`, HV2c 2026-12-15; only `commons/index.html`). Candidate for promotion on its 2nd use (Marketplace → Mine's check-in cards look alike) |
| Native basis | `ul > li > a` (cards and tiles navigate: links, not buttons) |
| Markup | For You: `ul.foryou > li > a.fy[.missing / .todo]`: a 54 px tile (`.jctile.fybadge` with the module icon, or the **Date tile** below for one event), `.txt` (`.kicker` in the card's colour, `b` title `dir="auto"`, `.meta`), `.chev`. The title is a name only: an event's full date and a booking's day and times go in the `.meta` line (RB3-b). A News card (INB) is `li.fynews > a.fy + button.btn.ghost.fyseen` ("Seen ✕", its own button, never inside the link, laid over the card's top end corner as a quiet text button with a 44 px target (its look is shared with `.btn.quiet` in `app.css`); the kicker and title keep clear of it; Zeeshan 2026-12-19). On every For You card the `.chev` sits at the bottom end and, after a failed call, `p.fyseenerr[role=alert]`. Show N More is a full-width `.btn.ghost`. Empty: `.fyempty` (solid outline); failure: `.fyfail` (`assets/wait.css`, shared with the page wait below) + `.btn.ghost` Try Again. Explore: `ul.tiles > li > a.tile` (`.row1` = icon + `b` name, then a `small` fixed line short enough for one line at 390 px). **From 390 px the icon is beside the name, up to 389 px above it**; a renamed section too long to sit beside its icon goes below it, and only a title longer than the whole line continues on the next, between words (one of 40 letters, the most allowed, can take three). A switched-off core module is a `div.tile.off` with a "Coming Soon" `.chip` on its own line at the end. The Cats tile uses the bottom bar's name (`jcModName`), the others their title. **Order (HDR-c):** Events, Bookings, Marketplace, Borrow, Pets, Cats, The Community, then Organizer (`li[data-tile=admin]`, organizers only, no explainer row). An odd tile count leaves the last tile centred on its row at the same width (`.tiles > li:last-child:nth-child(odd)`) Explainer: see **Explainer box** below (Shared since EVL) |
| Variants / states | `.fy.missing` red 2px outline, red line, red-tinted tile, no Missing label (a missing pet) · `.fy.todo` the same in amber, 1px (a to-do or an overdue return) · plain, green line (sign-ups, bookings) · **News** (missing, found, seen out, sign-ups open, new time, starting soon: Seen ✕) vs **To do** (stray reports, Marketplace, returns, organizer to-dos, the booking: no button, they leave when done) · the **notifications** To do card (`a.fy.todo.ahs`): kicker, title, one key line (`.ntbnote`, circled i) and its own Dismiss (`li.fynews`, as Seen ✕); never the steps, which live in the red bell's window and on Help; the card links to where the steps are (NTB, NTB3) · the **parcel** To do card (PN: `div.fy.todo[data-parcel]`, not a link: its own `.acts.row` across the whole card, under the text, with Directions, only when the sender's pin is known, Message on WhatsApp, only when the sender added a number, and Got It last, because it removes the others; no chevron, no Seen ✕) · "Updated" kicker on a News card that came back after Seen ✕ · empty card (worded by role) · failure box (never the empty card on failure) |
| Accessibility | Each card and tile is one link; its name is its text; 44px minimum; headings are `h2.group`; the chevron is `aria-hidden` and mirrors in Arabic |
| Wiring | `landing.js` `forYouCards(d)` builds the cards from the one `jc_home_for_me` read: tier order missing → to-do → deadline → booking; nothing dropped, the first 4 shown and the rest behind Show N More (FYM). With a v2 answer the News cards are one per item from `news` (`inbCards`); Seen ✕ calls `jc_inbox_dismiss` with the card's `{kind, ref, stamp}` (`inbWire`), the card leaves and focus moves to the next card. A v1 answer draws the coalesced cards with no button |
| Use / Don't | The Commons home only. **A new module adds its tile (`hv2_tile_<key>`), its explainer row (`hv2_x_<key>`) and, if it has something for the person, a `jc_home_for_me` key and a card kind, in its own plan** (HV2 premortem 2b) |
| Reference | `docs/qa/rb3-b/` |

### Date tile
| | |
|---|---|
| Status | **Shared** (RB3-b, 2026-12-29: `jcDateTileHtml(date)` in `assets/blocks.js`, `.jctile.datetile` in `app.css`): the Commons home's For You, the Events list (RB3-c) |
| Native basis | `span` |
| Markup | `span.jctile.datetile[aria-hidden] > span.mon + span.day`. `date` = the community's date, "YYYY-MM-DD" (`jcDateOf`), never the phone's |
| Variants / states | One size, 54 px. Month green in light, muted in dark (green on the tile is 4.41:1 there). `.jctile` alone is the same square for an icon |
| Accessibility | For the eye only: **the full date is always in the text beside it** ("Wed 2 Dec · …"). A screen reader skips the tile |
| Use / Don't | At the start of a card about one event. No date, or several events in one card: the Events icon in a plain `.jctile`. Never the only place a date is written |
| Reference | `docs/qa/rb3-b/`, `docs/qa/rb3-c/` |

### Event card
| | |
|---|---|
| Status | **Page-only** (`events/events.js` `row`, `events/events.css`; RB3-c, 2026-12-29) |
| Native basis | `ul.evlist > li` (upcoming) · `li > a` (closed: the whole card opens its numbers) |
| Markup | `.evcard[data-look] > .evtop` = tile (Date tile, or the Events icon when there is no date) + `.evinfo` (`b` symbol and name, `small` "Wed 2 Dec · at the place · homes in", `.evdesc` the description's first line, `.evlabels`) + Admin badge; then `.evacts` with Sign Up |
| Variants / states | Labels sit under the text: `.chip.good` "Your home is in" · `.chip.warn.soon` Coming Soon. Full, ended and sign-ups closed stay words in the line. A card that is over has no label and no description, and says "you took part" |
| Accessibility | The name's link covers the card; Sign Up and Admin sit above it. The tile is skipped by a screen reader |
| Use / Don't | `.evdesc` is one line with "…", words only (`descLine`). Never the organizer's formatting |
| Reference | `docs/qa/rb3-c/` |

### Page wait (Loading, Try Again)
| | |
|---|---|
| Status | **Shared** (BLK, 2026-12-27: `assets/wait.js`, `assets/wait.css`, strings `strings/blk.js`) |
| Native basis | `div[role=status]` with a `p`, and a `button` |
| Markup | `#wait.jcwait`, put before `#view` (before `#picker` on the Commons home) by the script, never by the page: `p.help` "Loading…", then `.fyfail` + `.btn.ghost` Try Again |
| Variants / states | Nothing for half a second · Loading… · after 10 s "This is taking longer than usual." · "Commons couldn't be reached. You're still signed in." |
| Accessibility | The `role=status` box is on the page from the start, so each line is read out; words follow the language button |
| Wiring | A page starts with `jcPageState()`, never `jcState()`. The wait leaves by itself once `#view` has content; a page without `#view` calls `jcWaitDone()`. `jcPageState(true)` keeps the message above what the page draws next (Account's form). Try Again reloads the page |
| Use / Don't | Every page that checks who is signed in: draw nothing in `#view` before the check answers. A section's own read keeps its own "One moment…" and retry. `blk-wait.spec.js` fails when a new page isn't in its list |
| Reference | `docs/qa/blk/` |

### A section's ask button (RQT, 2027-01-02)
"Request an Event", "Missing a Court or Pitch? Request It", "Report a Stray Cat", "Volunteer", "Suggest Info" (and Marketplace's Post): **above the list** when something is listed, so nobody has to scroll to find it; **under the empty line** that names it when nothing is. `btn ghost`, never twice on a screen. Two asks share one `.row`, side by side, never two full-width buttons on top of each other (Zeeshan 2027-01-02); the row puts them one under the other only where they don't fit. Community Cats: the page residents need first ("Found an injured cat?", `#caProFirst`, filled) has its own line above the row, because its name comes from the coordinators and can be long. On Pets it comes after the missing pets, which stay first. The cat team's own Cats tab keeps Report a Stray Cat at the foot (Add a Cat is at the top there).

### Explainer box
| | |
|---|---|
| Status | **Shared** (EVL, 2026-12-23: promoted on its 2nd use; CSS in `app.css`, markup `jcExplainHtml(rows, opts)` in `assets/blocks.js`). The Commons home's "What You Can Do Here" (H4) and the Events list's Kinds of Events. The home still draws its own markup until `landing.js` moves onto `jcExplainHtml` (EVL shared change S4); the output is the same |
| Native basis | `ul > li`; tappable rows `ul > li > button` |
| Markup | `div.explain > ul > li` = module icon (`jcIcon`, 20 px, accent) + `div` (`b` bold lead, a space, `span` the rest in muted) · optional `p.foot` under the rows · **tappable** `div.explain.tap > ul > li > button.xrow` = the same icon and text + `.chev` at the end side |
| Variants / states | Read-only (home) · `.tap` (each row opens something: Events → the request window with that kind picked) · a row's optional `chipHtml` (a label after its text): on the home a section that is off keeps its row, `li.off` with its tile's Coming Soon badge (`.chip.soon`) and dimming (HCR-08) |
| Accessibility | A tappable row is one `button`, ≥ 44 px, its name is its text; the chevron is `aria-hidden` and mirrors in Arabic; the heading above is `h2.group` |
| Use / Don't | A short list of "what this is" rows, name and one line side by side (mockup B). Not for settings that open their own screen (Settings rows: name above its line) |
| Foldable (Events, RB3-c, KOP) | While an event is planned the box sits under the events (Request an Event is above them, RQT) behind a **Tap-to-open line** that starts open on every visit (Zeeshan 2026-12-29); with nothing planned it is open under its `h2.group`, above the button |
| Reference | `docs/qa/rb3-b/` (home), `docs/qa/rb3-c/` (Events) |

### Install steps (Add to Home Screen)
| | |
|---|---|
| Status | **Shared** (`assets/install.js`, AHS 2026-12-17) |
| Native basis | `ol` (iPhone: numbered "Step 1 / 2 / 3") · `ul` (other phones) · `button` (Install, only when Chrome offers it) |
| Markup | `jcInstallPlatform()` (app · iphone · android · samsung · android_other · desktop), `jcInstallStepsHtml(p, { turnOn, ghost })` → `ol.helplist.ahssteps` / `ul.helplist.ahssteps`, `jcInstallWaHtml(p)` ("Opened from WhatsApp?" line), `jcInstallLinkHtml(root)` (link to `/help/install/`). A line's words go through `jcStepHtml(text)` (`assets/nav.js`): `**x**` is bold, `{share}` `{lines}` `{dots}` `{more}` `{add}` `{install}` is that small icon, `{app}` the real app icon (ISI, 2026-12-28) |
| Icons | `svg.stepi` / `img.stepi.stepapp` inside `span.stepw`, which keeps the icon on one line with the word before it. Our own line drawings in the text's colour, no box (a box looks like a button), never mirrored, hidden from screen readers: the words must make sense without them. Never a picture of a phone or a copy of Apple's or Google's artwork |
| Variants / states | iPhone: Step 1 Add to Home Screen → Step 2 open from the icon and sign in → Step 3 Turn On (never a Turn On button in Safari). Android / desktop: install is recommended, never required; the browser-menu steps always show, the Install button only beside them |
| Wiring | `jcInstallWire()` after `innerHTML`; `jcInstallOnChange(fn)` redraws when Chrome's install offer arrives or is used |
| Use / Don't | The install page, the sign-up "Stay in the loop" step, My Home → Account → Notifications. Two places have their own wording and must be changed with it: the bell's window (`strings/ntb.js`, `ntb_ios_*`) and My Home's "Save Commons as an app" (`strings.js`, `inst_*`). `tests/e2e/specs/install-steps.js` lists the words and icons all of them must show. Don't write install steps anywhere else |
| Reference | `docs/qa/ahs/`, `docs/qa/isi/` (icons) |

Status line: `p.status` (`.ok` green, `.warn` amber) is shared in `app.css` since AHS (2026-12-17; it was My Home's own). Use it for a one-line state under a control; Events and Pets still carry their own copies.

### Card actions
| | |
|---|---|
| Status | **Shared** |
| Native basis | `button` |
| Markup | `.row` (or `.acts`) of `.mini` buttons at the **foot** of the card. `.acts` outside a list card (an alarm, a share block): `.jcpage .acts` (`app.css`, DS-4a) |
| Variants / states | `.mini` · `.mini.danger` · `:disabled` |
| Accessibility | 36px min; the label names the action ("Edit", not "✎") |
| Use / Don't | Never stacked loosely or floating beside content (D11). The card's main action may be an accent `.mini` |
| Reference | `design/admin.jpg` |

### WhatsApp share block
| | |
|---|---|
| Status | **Shared** (`jcWaShareHtml(o)` / `jcWaShareWire(o, done, fail)` in `assets/blocks.js`, `.wamsg` in `app.css`; promoted on its 3rd use, WSH 2026-12-11) |
| Native basis | `p`, `a` |
| Markup | `p.wamsg#<id>WaText` (the message, dashed box, each paragraph in its own direction) + `.acts`: `a.btn#<id>WaGroup` (only with a group invite link, `jcWaGroupOk`: copies the message, then the group opens) + `a.btn.ghost#<id>WaAny` (`wa.me/?text=`, WhatsApp's own chat list). Links are attributes set by the wire function, never markup. On a pet's page (`.share`, `pets.css`) the two buttons have equal widths, side by side where both labels fit |
| Use / Don't | Pets (missing / seen), Cats report thank-you, Events organizer Share (in a `jcKeySheet` window, title "Share to WhatsApp"). Community-wide news is shared this way, never by email (email rule 8). Never a copy of the block in a module |

### WhatsApp group link screen
| | |
|---|---|
| Status | **Shared** (`jcGroupLinkHtml(o)` / `jcGroupLinkWire(o, save)` / `jcGroupLinkCheck(v, fromSave, had)` in `assets/blocks.js`, MK-WA-b) |
| Markup | `h2.group` "What it does" + `p.desc` · "How to get the link" + `ol.helplist#<id>How` (5 steps; step 1 the module's own) + `p.help` · "Who sees it" + `p.desc` · `.panel#<id>Group`: `label.field` + `input#<id>Link` (ltr) + `.row` Save Link / Remove Link (only with a link) + `a.btn.ghost#<id>LinkTest` (only with an invite link, href set as an attribute) |
| Use / Don't | Each module's own WhatsApp group (Pets in Organizer Tools; Classifieds on Marketplace → Reports), opened from a settings row. An empty Save never clears blind; the link is checked with `jcWaGroupOk` before sending. Never a copy in a module |

### Settings rows
| | |
|---|---|
| Status | **Shared** (`jcSetRowHtml(id, title, desc, hot, href)` in `assets/blocks.js` since MK-WA-b; Organizer Tools' own `setRow` moves onto it with MK-WA-shared-changes S1) |
| Native basis | `ul > li > button` |
| Markup | `ul.setrows > li > button.setrow` = `span` (`b` name + `small` one line) + `.chev` |
| Variants / states | `.setrow.hot`: the line in accent (something needs attention) · with `href` the row is one link, `a.setrow`, in the ink colour, for a list of typed names such as My Home's Our Year (RB3-h1); a long name ends in "…", except in Our Year, where it wraps (`#history b` in `home.css`) · no `desc`: no second line · the choice you are in now is a row you can't tap: `div.setrow[aria-current="true"]` with a green `.chip` in place of the chevron (My Home → Account, My communities; `.mcohere` in `home.css`) |
| Accessibility | 56px rows; chevron mirrored in Arabic |
| Use / Don't | A list of things that each open their own screen (Organizer Tools → Community, My Home → App). Reference: `docs/qa/mha/` |

### Collapsible groups (accordion)
| | |
|---|---|
| Status | My Home only (`pushGroupHtml` in `home/home.js`, `.pushgroup` in `home.css`; NTF-a, 2026-12-26). Move it to `app.css` on its 2nd use |
| Native basis | `h2 > button[aria-expanded][aria-controls]` + a list with `hidden` |
| Markup | Heading row: icon, name, a count under it ("2 of 3 on"), chevron, then the group's own switch as a separate button beside the heading button |
| Variants / states | Closed (chevron down) · open (chevron up); the same in Arabic. All start closed; several can be open; stays as left through a save |
| Accessibility | Heading at least 56px; the switch never opens the group and the heading never switches; a closed list is out of the tab order |
| Use / Don't | A long list of settings grouped by section. Not for one line of supporting text (Tap-to-open line) or things that open their own screen (Settings rows). Reference: `docs/qa/ntf-a/` |

### Record rows (care / status history)
| | |
|---|---|
| Status | **Shared** |
| Native basis | `ul > li` |
| Markup | `ul.care > li` = `.nm` name, `.st` state, `.note` (Cats: vaccines, invoices, status history) |
| Variants / states | `.st-done` green · `.st-due` amber · plain muted ("Not recorded") |
| Accessibility | State is a word, not only a colour |
| Use / Don't | Any record or status history. **Never a bulleted list (D5)** |
| Reference | `design/pet-stray.jpg` (CARE RECORD; the stray page was retired in CC-7c; screenshot kept as the reference) |

### Filters · search · sort choice
| | |
|---|---|
| Status | **Shared** |
| Native basis | `button` group · `input` · `button` group (+ `p`) |
| Markup | `jcChipsHtml({id, prefix, label, items, current, multi, legend})` → `.filters` (`multi`: `current` is an array, each pill toggles; `legend: true`: the label shows above the row as a `fieldset > legend`, like choice pills — **use it whenever a screen has two filter rows**, so two pressed "All"s read as two filters, e.g. Marketplace Type + Category, 2026-12-15) · `jcSearchHtml({id, placeholder, value})` · `jcSortChoiceHtml(o)` (`map.js`) → `.sortbox` › `.opts.sortopts` + the reason line · `jcSortedHtml(o)`: a status line only (Pets' owned pets, where there's nothing to choose) |
| Variants / states | Filter pill with a count `.n`; pressed = accent ring. **Several at once** (IM-1, 2026-12-08: map layers): `jcChipsHtml({ …, multi: true, current: [keys] })`, each tap toggles one pill; same look, a help line says "Tap to show or hide" — use only where choices genuinely combine (layers), never for a pick-one filter. Sort choice (Events UI review E3, option B, 2026-11-25): **By Number · Nearest Home · Nearest Me** on Events, **Nearest Home · Nearest Me** on Courts and Cats stations, one line, equal widths. No home pin → Nearest Home disabled and one line says why (never colour alone) |
| Accessibility | Filters and sort `role=group` + label (with `legend: true` the `fieldset > legend` names the group instead), `aria-pressed`; search has `aria-label`, `inputmode=search`, `dir=auto`, matches without accents / Arabic short vowels; its clear (×) `.jcsearch-x` (HLF, 2026-12-20) is a 44px button at the end side, labelled "Clear search" / "مسح البحث", hidden while the box is empty |
| Wiring | `jcChipsWire(id, prefix, onPick)` (focus returns to the pill) · page filters on `input` (the × clears the box, fires `input` and puts focus back: nothing to wire) · `jcSortChoiceWire({ onHouse, onNear, onError, alive, late })` (Nearest Me asks for location once per visit) |
| Use / Don't | Order on a list page: urgent group → filters → search → sort choice → cards. Never a "Sorted by" line plus a button for the same choice |
| Reference | `design/pets-list.jpg` |

---

## 4. A thing's own page (pet, cat)

### Hero header
| | |
|---|---|
| Status | **Shared** (`app.css` + `jcHeroHtml(o)` in `assets/blocks.js`, DS-3b) |
| Native basis | `div` + `h1` |
| Markup | `jcHeroHtml({ photoHtml, name, afterNameHtml, meta, chipsHtml })` → `.pthero` = photo tile 104px (`jcPetPhotoHtml(p, 34, "tile", {view:true})`) **beside** `.ptwho` (`h1 dir=auto`, `.meta` "Kind · Status", chips; a pet: "Kind · Home · Village", with no Lives at row below, RB3-f). Sub-tabs follow (About · Sightings · Map) |
| Variants / states | A state box (§4) sits between hero and tabs when it applies · **A listing** (RB3-e): the bold price or the Free / Available / Lent label goes under the name through `chipsHtml`, with no `meta` and no Price or Status row in the facts below · **Message box** (`contactHtml` in `marketplace.js`): a `.panel` holding who to message, then Message on WhatsApp; no contact, no box |
| Accessibility | Photo opens the viewer (button); name mirrors in Arabic (`design/pet-stray-ar.jpg`) |
| Use / Don't | Every page about one animal / thing with a photo. **Never a full-width photo stacked above the name (D3)**. Several photos: the first is the tile, the viewer gets them all (Cats). A story under the hero: `p.desc dir=auto` (`.jcpage .desc`, `app.css`) |
| Reference | `design/pet-stray.jpg` |

### Facts list
| | |
|---|---|
| Status | **Shared** (`app.css` + `jcFactsHtml(pairs, id)` in `assets/blocks.js`, DS-3b), Arabic alignment fixed |
| Native basis | `dl` |
| Markup | `jcFactsHtml([[label, value], …], id)` → `dl.facts > dt + dd[dir=auto]`, two columns: muted bold label, value |
| Variants / states | Long sets split under `h2.group` labels (Cats: About · Health · Where) |
| Accessibility | `dl` reads as label/value pairs |
| Use / Don't | Any label → value facts. **Never bullets (D3)** |
| Reference | `design/pet-stray.jpg` |

### Sightings block
| | |
|---|---|
| Status | **Shared** list: `jcEntriesHtml(o)` in `assets/blocks.js` (DS-3b) — the dated-entry list for sightings, care logs and activity (Pets sightings + care log, Cats Activity / station history / a cat's Activity, DS-4b); each module keeps its own data + RPCs and its own report button |
| Native basis | `button` + `ul` |
| Markup | `.btn` "Report seeing ⟨name⟩" **filled while the animal is missing** (finding it is the page's job), ghost in `.acts` otherwise; on a missing pet's page it is a full-width `.btn.wide` above the tabs, on every tab, and its form opens on Sightings (RB3-f), e.g. "Seen ⟨name⟩ out on their own?" (Pets UI review P2, 2026-11-25); once a pet at home is reported, a "Reported just now" line replaces it for the visit → `jcEntriesHtml({ heading, id, items: [{ meta, bodyHtml, liAttrs }], empty, emptyAttrs, afterHtml })` = `h2.group` (omit `heading` inside a tab it would repeat) → `ul.bklist` (`.meta` kind · when · where · by, body, optional `jcMiniHtml`, then one `.acts` row at the foot: `jcMapLink` + the entry's buttons) → `afterHtml` (retention line, "Show older") |
| Variants / states | Empty: `p.help` instead of the list |
| Accessibility | Mini map is `role=img` + label; the link beside it is the real target |
| Wiring | `jcMinisDraw(st, root)` after `innerHTML` (builds each `.ptmini` once scrolled into view; the page keeps `st = { maps: [], obs: null }` and calls `jcMinisClear(st)` before a redraw). Newest 10 with a pin get a map |
| Use / Don't | Every "seen this animal" feature. One component, not a Cats-only one (D4) |
| Reference | `design/pet-sightings.jpg` |

### No home yet
| | |
|---|---|
| Status | **Shared** (`jcNoHomeHtml(id, key)` in `api.js`, Events UI review E4, 2026-11-25; Events, Courts, Pets) |
| Markup | `p.help#<id>` with the module's sentence ("Claim your home first to …") + `.row` › `a.btn` **Claim My Home** → `../home/` |
| Use / Don't | Where a module needs a home and the account has none. The filled button is the next step, so it's the one primary action on the screen. Don't use a bordered notice or a ghost "Go to My Home" |

### Full-page message (a section that is off, page not found)
| | |
|---|---|
| Status | **Shared** (`jcPlaceHtml(o)` and `jcSectionOffHtml(key, id, cfg, me)` in `assets/blocks.js`, drawn by `jcSectionOff(key, id, cfg, me, paint)`; `.jcplace` in `app.css`, words in `strings/off.js`; RB3-j) |
| Markup | Centred: an 88 px circle with the section's icon in the muted colour (or the Commons ring, always green), `h1`, one sentence, then `ul.setrows` links and full-width buttons |
| Variants / states | Section off: rows for the sections that are open, Back to Commons; a community admin also gets Open Modules · Commons Emails: its own buttons · `404.html`: the same classes written by hand, because it loads only `theme.js` |
| Accessibility | Icon and ring `aria-hidden`; one `h1`; `#view` is `aria-live`, so a change is read out |
| Use / Don't | When the whole page has nothing else to show. An empty list uses "Empty screen"; a failed load uses "Page wait". Never a link to a section that is off, never "off" when the settings couldn't be read |
| Reference | `docs/qa/rb3-j/` |

### Empty screen (first run)
| | |
|---|---|
| Status | **Shared** (`jcEmptyHtml(id, key, o)` in `api.js`, FRM-a 2026-12-23; strings in `strings/frm.js`). Residents' 13 first-run empty lists (FRM-a) and 16 organizer / admin ones (FRM-b) |
| Markup | `p.help.jcempty#<id>`: one line, at most two short sentences: what the screen is for, then the first step naming its button by its exact label (`{b}`, filled from the button's own key) · then, only where the screen has no such button already, `.row` › `.btn` (or `.btn.ghost` when the screen already has a filled primary) |
| Use / Don't | Only when a list is empty for a first-time reason; a filter, search or day with nothing keeps its own line (`*_none_filter`, `*_no_match`). Never a second copy of a button already on the screen: the line names it instead. No home → the "No home yet" screen, never a button that would fail. Not `p.sub`, not a bordered `p.notice` |
| Reference | Pets → My Pets with no home ("No home yet" above) |

### State boxes
| | |
|---|---|
| Status | `.alarm`: **Shared** (`app.css` + `jcAlarmHtml(id, text, bodyHtml)` in `assets/blocks.js`, DS-4a; Pets + Cats) · `.seenbox`: **Module-only** (`pets/pets.css`) |
| Markup | `.alarm` (red 2px: missing; optional note `p` + `.acts` row) · `.seenbox` (amber 2px: heads-up) · `.notice.warn` (amber 1px: a heads-up line inside a card, e.g. a feeding visit's problem; **Shared**, `app.css`, Cats UI review 2026-11-25). A plain `.notice` (accent) is never used for a problem |
| Use / Don't | Above the tabs, on every tab. Red only for a real alarm |

### Photo + viewer
| | |
|---|---|
| Status | **Shared**, with zoom (DS-3c, D12) |
| Native basis | `button` (tappable photo), `dialog` (viewer) |
| Markup | `jcPetPhotoHtml(p, size, cls, {view})` (`pet-photo.js`); `.ptph` `.thumb` 44px · `.tile` · `.big`; placeholder until loaded, or when there is no photo or it can't be loaded: the paw; a page sets its own once with `JC_PET_PHOTO_ICON` (Cats: the cat's head, also in the viewer, RB3-g), Marketplace and Borrow: their own, also in the viewer, SMF. A `.tile` that opens several photos carries a `.ptcount` badge ("1 of 3", the viewer's own `pv_count`; 2026-12-10) |
| Variants / states | `{view:true}` or a list of paths → opens `jcPhotoView(paths, i, from)`: full screen, count, prev/next, **Zoom** (button `#pvZoom`, one label, state in `aria-pressed`) or a double-tap on the photo = 2.5× toward the tapped point; drag — or the arrow keys — to look around (the photo always covers the screen). Zoom waits for the photo to load. While zoomed a drag never changes photo and a tap never closes; a new photo starts unzoomed |
| Accessibility | Count `aria-live`; prev/next labelled, mirrored in Arabic; ←/→ keys; one-finger swipe; focus returns to the photo on close |
| Wiring | `jcPetPhotoFill()` after `innerHTML` |
| Use / Don't | Every photo of a person's animal. Don't build a second viewer |

---

## 5. Forms

### Panel + Save + danger zone
| | |
|---|---|
| Status | **Shared** |
| Native basis | `form` / `div` |
| Markup | `.panel` (surface, 14px radius, 12px gap) → fields → one full-width `.btn` Save **at the bottom of everything**. Destructive actions in a separate `.panel.danger-zone` below (`.btn.ghost.danger`) |
| Use / Don't | Photos, extra sections, merge go **above** Save, never in boxes after it (D14) |
| Reference | `design/pet-edit.jpg` |

### Number boxes
| | |
|---|---|
| Status | **Platform Metrics only** (`boxes()` in `admin/metrics/metrics.js`, `.numboxes` in `admin.css`, RB3-i, 2026-12-30). A second user moves both to `blocks.js` and `app.css` |
| Native basis | `dl` |
| Markup | `dl.numboxes > div > dt` name `+ dd` number, with an optional `dd.of` ("of 124"). Drawn number, "of 124", then name |
| Variants / states | Always three equal boxes in one row, also at 320 px, where the text is a little smaller. A missing number is a dash, never 0 |
| Accessibility | Reads as name, number, "of 124" |
| Use / Don't | The totals a screen opens with. More than three, or long values: the Facts list |

### Number table
| | |
|---|---|
| Status | **Platform Metrics only** (`kindTable()` in `admin/metrics/metrics.js`, `.numtable` and `.numname` in `admin.css`, NTK, 2027-01-01; Zeeshan: "Make sure the notification report is easy to read", "Tables even"). A second user moves both to `blocks.js` and `app.css` |
| Native basis | `table` |
| Markup | In a `.care` card: `h2.nm.numname`, then `table.numtable` named by it. Group headings (7 days, 28 days) over column headings (Sent, Opened); then one `tbody` per thing: its name across the whole width, its numbers under it |
| Variants / states | A number or a column heading never breaks over two lines, also at 320 px; a name wraps between words, never inside one. A missing number is a dash, never 0 |
| Accessibility | `scope` on every heading; a code as a name keeps its own direction and lines up with the names |
| Use / Don't | The same few numbers for several things, to compare. One thing: Number boxes or the Facts list. Never a sentence with four numbers in it |

### Tap-to-open line
| | |
|---|---|
| Status | **Shared** (`app.css`, promoted on its 2nd use, Pets UI review P5, 2026-11-25): Home's install steps, Pets' photo details, Events' Kinds of Events and Past Events, a court's Earlier today, the bookings notice, and Platform Metrics' long sections |
| Native basis | `details` › `summary` (keyboard and screen readers for free) |
| Markup | `details.more` › `summary` (accent, bold, ≥ 44px) + the content (`p.help`). A line that folds a list is `jcFoldHtml` (`blocks.js`), class `.fold` (`app.css`): an arrow at its end, down when closed and up when open. Events: Kinds of Events starts **open** (`{ open: true }`), Past Events starts closed. Bookings (RB3-d), closed at first: **Earlier today (4)** folds only slots that have ended, or free ones that have started; never one that can still be booked or is still running. Platform Metrics (RB3-i): Last 12 weeks, Retention, Funnel, Sources and Modules, closed at first; one left open stays open after Refresh or a language switch (`.metfold`, a line between each) |
| Bookings notice (`.bkwhy`) | Always on Bookings and on each court, never dismissed: one quiet sentence, only "Why?" in accent and underlined; it opens the full wording (Zeeshan 2026-12-28) |
| Use / Don't | Long supporting text that must stay on the screen (a disclosure) but shouldn't bury the form: one line visible, the rest a tap away. Never for something the person must act on |

### Label · fieldset · legend · help
| | |
|---|---|
| Status | **Shared** |
| Native basis | `label`, `fieldset`, `legend`, `p` |
| Markup | `label` wraps its control (column, 13px muted bold) · groups: `fieldset > legend` · help under a field: `p.help` · a muted second line under a name in a label (a person's masked email, a role's note): `<small class="lblsub">` (`label.check span small` in tick labels), one rule in `app.css` (ME, 2026-12-12) |
| Accessibility | Every control has exactly one accessible name |
| Use / Don't | **One caption per control: legend or label, never both saying the same word (D8)** |

### Text input
| | |
|---|---|
| Status | **Shared** (one field rule in `app.css` for text / email / password / number / tel / url / date / time / datetime-local, `textarea`, `select`). A new input type joins that rule's list — never module CSS (CC-5: `url` was missing and drew as a browser box) |
| Native basis | `input` |
| Variants / states | `:disabled` (opacity .6, shared with `select` / `textarea`) · focus ring |
| Accessibility | 16px text; `dir="auto"` on free text |

### Textarea
| | |
|---|---|
| Status | **Shared** (`app.css`, DS-3a) |
| Native basis | `textarea` |
| Markup | Same look as text inputs; min-height 80px; vertical resize. Taller box: the `rows` attribute, never module CSS. Optional `jcRichToolbar` (§5 rich text) |

### Dropdown (`select`)
| | |
|---|---|
| Status | **Shared** (`app.css`, DS-3a) |
| Native basis | `select` |
| Markup | Field look, min 46px, `appearance:none` + one chevron drawn with `--jc-muted` on the end side (left in Arabic) |
| Use / Don't | Per the choice table (§1). **Never redraw the form on `change` and re-focus a new `select`**: on iPhone it can re-open the picker (D9). Update only the dependent part: toggle `hidden` on a wrapper, or rebuild the dependent `select`'s options (Cats sighting form, visit form, cat editor — spec "DS-4b D9", Chromium + WebKit). A fixed list in a fieldset: the select is `aria-labelledby` the legend, no second label (D8) |

### Date · time · datetime
| | |
|---|---|
| Status | **Shared** (`app.css`, DS-3a). Exception: Courts day view's `.cdbar` date (an invisible input over its own pill, iOS fix) |
| Native basis | `input[type=date|time|datetime-local]` |
| Markup | Field look, min 46px, `appearance:none`, allowed to shrink (`min-width:0`); `color-scheme` inherited from the theme |

### Choice pills
| | |
|---|---|
| Status | **Shared** (the Events and My Home overrides removed in DS-3a); builder `jcPillsHtml(o)` in `assets/blocks.js` (DS-4b, used by Cats, and by My Home for the home type since RB3-h2). Pets / Organizer Tools / Events / My Home's Light or Dark still hand-build the same markup — switch when next touched |
| Native basis | `button` in a `fieldset` |
| Markup | `fieldset > legend + .opts > button[aria-pressed]` (+ optional dependent field inside the fieldset: `afterHtml`) |
| Variants / states | Pressed = accent ring |
| Accessibility | `aria-pressed`; 40px min |
| Use / Don't | Per the choice table (§1) |
| Reference | `design/pet-edit.jpg` (Kind of animal) |

### Village tiles
| | |
|---|---|
| Status | Module-only (My Home: `.villages > .choice` in `home/home.css`). `admin.css` has another `.choice` with its own meaning |
| Native basis | `button` in a `fieldset` |
| Markup | `button.choice[aria-pressed]` = `b` name + `small` second name (the other language), two in a row; on phones under 360px one under the other, because two bold names don't fit. In a wider font a name takes two lines, never leaves its tile |
| Variants / states | Chosen: the 2px accent ring, as on every choice. Not delivered yet: `disabled`, no fill, muted name and "Coming …", never faded: the reason must be readable |
| Use / Don't | Your Home and Fix Your House Details. Choosing a home's village elsewhere is a dropdown |
| Reference | `docs/qa/rb3-h2/` |

### Checkbox
| | |
|---|---|
| Status | **Shared** (`app.css`, DS-3a): `accent-color:var(--jc-accent)`, never browser blue (D13) |
| Native basis | `input[type=checkbox]` or `radio` in `label.check` |
| Markup | `label.check` (row, 20px box, then the text in 600 weight; a two-line option: `span > b + small`) |
| Reference | `design/pet-edit.jpg` (shows the blue to fix) |

### Tap-to-pick grid
| | |
|---|---|
| Status | **Module-only** (Cats `.caPicks/.caPick`) |
| Native basis | `button[aria-pressed]` |
| Use / Don't | Pick several things by photo (cats in a visit) |

### Rich text
| | |
|---|---|
| Status | **Shared** |
| Markup | `jcRichToolbar(textarea, preview)` + `jcRich(src)` (`rich.js`); `.rich`, `.richpreview` |
| Use / Don't | Event descriptions. Stored as plain markers, rendered by `jcRich` |

### Diagram in a page (HTD)
| | |
|---|---|
| Status | **Module only** (Community Cats → Protocols: `cats/diagrams.js`, CSS in `cats.css`) |
| Markup | A line of its own in the page's text, `[[diagram:records]]` · `log` · `tnvr` · `merge`. `jcRich` asks `jcDiagram(name)` → `figure.dgm > figcaption` + real lists and text, never a picture |
| Variants / states | On a page without `diagrams.js`, inside a sentence, or with an unknown name, the line stays plain text |
| Accessibility | All words are text in reading order; arrows are `aria-hidden` and mirror in Arabic |
| Use / Don't | At the top of a How To page, the text stays below it. The words come from the strings pack (`ca_dg_`), and from the app's own label where it has one (log types, TNVR stages). Nothing in it looks tappable: no fill, no chevron |

### Info list, page and editor (CC-8b, CC-8c)
| | |
|---|---|
| Status | **Shared** (`assets/info-pages.js` to read, `assets/info-editor.js` to write). Used by The Community → Info, Organizer Tools → Community → Info, and Community Cats → Protocols (reads and writes, `cats/protocols.js`) |
| Markup | List: `jcInfoRowsHtml(pages, labels)`, rows as `button.setrow[data-page]`. Page: `jcInfoPageHtml(p, whenKey, cfg, labels)`, its text and its rows' text. Editor: `jcInfoEditor(o)`, then `jcInfoEdList()` · `jcInfoEdPage()` · `jcInfoEdPin()` from the page's own views |
| Variants / states | The editor takes its server calls, view names, titles, rights check and map from `o` (listed at the top of the file). Optional, and only Protocols sets them: other words, "Who can read this page?", its own labels, the check before a second add. `labels(p)` adds chips on their own line under the name (`span.head`). In Protocols a name in the list is always whole, on as many lines as it needs (`#caPro b`); in Info it ends in "…". A `https://wa.me/` link says "WhatsApp", any other "Open Link". Instructions are bullets: `privacy()` as a list, a help text with line breaks. Once something is changed the form carries `data-no-autoreload` |
| Wiring | After a page is drawn: `jcInfoFillRows(p)` adds each row's buttons, and removes the `.acts` of a row without any. A click on `[data-page]` is the page's own to handle |
| Use / Don't | Pages of text with rows of Call, Email, Link or Directions. One editor per page: it keeps a single state |

---

## 6. Maps

| Piece | Status | Markup / function | Use |
|---|---|---|---|
| Full map | Shared | `jcMapHtml` / `jcBigMap` (`map.js`); `.evmapwrap > .evmap`, `mapui.css` | A module's map tab |
| Pin popup | Shared | `jcPopHtml({head, body, acts})`; `.pop` | Every pin |
| Map key | Shared | `jcKeySheet` / `jcKeySheetHtml`; `dialog.sheet .legend` | "Map Labels" |
| Pin picker | Shared | `jcPinPickerHtml` + `jcPinPicker`; `.pinmap` (fixed ring, map pans) | Choosing a place |
| Start of a pin map | Shared | `jcPinStart` (`map.js`) | Where a pin picker opens: the saved pin, else the community |
| Place heading | Shared | `jcPlaceHeadHtml` + `jcPlaceChip`, `jcSpotName`, `jcPlaceMonth` (`assets/places.js`); `.plhead` (`mapui.css`) | A place in a list: The Community → Places, Organizer Tools → Places |
| Where field | Shared | `jcWhereHtml` / `jcWhereWire` (`where.js`) | "Where" on a report form |
| Mini map | Shared | `jcMiniHtml(lat, lng)` + `jcMinisDraw` / `jcMinisClear` (DS-4b); `.ptmini` in `app.css` | A still dot inside a list entry |
| Map links | Shared | `jcMapLink(lat, lng, cls)` "Open in Google Maps" — where something was **seen** · `jcDirLink(lat, lng)` "Directions" — a place you **go** (stations, venues) | Never build either link inline |
| You-are-here | Shared | `jcMeDot`; `--jc-me` | Every map |

Accessibility for all maps: the map is never the only way to reach information. Each pin's content is also in a list,
and each mini map has a text link next to it.

---

## 7. Dialogs

| | |
|---|---|
| Status | **Shared** |
| Native basis | `dialog` (`showModal`) |
| Markup | `dialog.sheet > .sheethead (h2 + close)` · photo viewer: `dialog.photoview` |
| Accessibility | Esc closes (native `dialog`). Photo viewer returns focus to the photo (`jcPvBack`); other sheets: not verified — check when building one |
| Use / Don't | Never a custom overlay `div` |

---

## 8. Never

1. **Never style bare elements in module CSS** (`select`, `input`, `textarea`, `label`, `button`), with or without a
   type or a parent selector (`.panel textarea` counts). Fix the shared look in `app.css` for everyone. (DS-5 CI.)
2. **Never copy a shared or module-only piece into another module.** Promote it (§10). (DS-5 CI: duplicate rules.)
3. **Never a heading that repeats the tab name** inside the tab (D1).
4. **Never bulleted lists for facts or history**: `dl.facts` / `ul.care` (D3, D5).
5. **Never two captions for one control** (D8).
6. **Never a dropdown for ≤ 5 fixed choices; never pills for a list that grows** (§1 choice table, D7).
7. **Never chips that do something, or buttons that look like chips.**
8. **Never colour as the only signal; never a reserved signal colour as decoration.**
9. **Never raw colours or physical left/right** in module CSS.
10. **Never a module-only action** where a sibling module already has the same action: use its placement and
    wording ("Report seeing ⟨name⟩", one "Log activity" entry point, D10).

---

## 9. Screens to match

| If you're building… | Match | Screenshot |
|---|---|---|
| A list of animals / things with photos | Pets list | `design/pets-list.jpg` |
| A list of places with a map (stations) | Pets Strays tab (retired in CC-7c; screenshot kept as the reference): map above a nearest-first list (Cats Stations, DS-4c) | `qa/ds-4c/c-stations.jpg` |
| One animal's / thing's page | Pet page, About (a stray's page, retired in CC-7c; screenshot kept as the reference) | `design/pet-stray.jpg` · AR `design/pet-stray-ar.jpg` |
| A sightings or activity log on that page | Pet page, Sightings | `design/pet-sightings.jpg` |
| An add / edit form | Edit pet | `design/pet-edit.jpg` |
| An organizer list with card actions | Organizer Tools → Events | `design/admin.jpg` |
| A page with nothing to show but a way on | A section that is off | `qa/rb3-j/1-section-off.jpg` |

---

## 10. Changing this system

### Promoting a module-only piece (the 2nd use)
The plan for the feature that needs it marks it **EXTRACT** in its Prior Art table (`/plan-change` Step 1b). In
**the same PR** as the second use:

1. Move the CSS to `app.css` (or a shared `assets/*.css`) and the markup to `assets/*.js` as `jcXxxHtml` / `jcXxxWire`.
2. **Delete** the module copy; the first module now calls the shared one.
3. Set this entry's Status to **Shared** and point Markup at the new function.
4. Re-take the reference screenshot for **both** modules; the PR's visual Done-when compares them.

### A new rule found during a build
Add it here (an entry field or a "Never") in the same PR (`/ship-pr` step 1b).

### What enforces this
| Check | Catches | Where |
|---|---|---|
| Prior Art + Screens to match tables | Building without looking | `/plan-change` Step 1b |
| Visual Done-when (side-by-side) + UI review | Re-invention that looks different | `/plan-change` Step 4, `/ship-pr` 1b |
| Bare-element guard | Module CSS restyling shared controls | CI `design-guard.yml` (`tests/ci/design-guard.mjs`) |
| Duplicate-rule guard | The same rule body (≥ 3 declarations) in two CSS files | CI `design-guard.yml` |
| Plan conformance table | The build ignoring the plan's rows | `/ship-pr` step 3b |
| Plan-followed guard | A PR body without Done when / Screens to match / Plan conformance | CI `plan-followed.yml` |

**Baseline** (`tests/ci/design-guard-baseline.txt`): the offenders that existed on 2026-11-19 — 51 bare-element
rules and 19 duplicated bodies across all modules (after DS-3a: 23 and 15). It may only **shrink**: a new offender
fails, and so does a line that no longer matches (you fixed it: delete or update the line in the same PR). A
duplicate is matched by its rule body: removing one copy is a fix, moving a module copy into `commons/assets/` is a
promotion, and a copy appearing in another module fails. Never add a line to make CI pass.
