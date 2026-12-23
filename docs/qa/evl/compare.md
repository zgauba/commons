# EVL row 7: Events list vs mockup B, and the Commons home before / after

Taken 2026-12-23, phone size (Playwright `mobile`, 390 px), stubbed backend, member, every module on.
Events list: `SHOT_DIR=… playwright test evl.spec.js` (full page). Home: `/shot` harness (`playwright.shot.config.js`,
`SHOT_PATH=` hub, member, full page) on `origin/main` (51ba8f4) and on `feat/evl`. Mockup B from artifact
H2mMJBUvaaiQy5MobmWB3S (`B-en.png`, `B-ar.png`, `B-ar-past-open.png`, copied here).

## Events list: `list-en.png` / `list-ar.png` / `list-past-open-{en,ar}.png` beside `B-en.png` / `B-ar.png` / `B-ar-past-open.png`

| Part | B | Built | Same? |
|---|---|---|---|
| Group heading | "KINDS OF EVENTS" (`h2.group`, muted caps); AR «أنواع الفعاليات» | same | Same |
| Box | one rounded box, rows divided by a line | same (`div.explain.tap`) | Same |
| Row | Events dot icon at the start · **name** bold + one-liner muted on the same line, wrapping under the name · arrow at the end | same; AR mirrored (icon right, arrow left pointing left) | Same |
| Rows and wording | Halloween, Haq al Laila, Community Gathering, Market, Yard Sale, Holiday Lights with B's one-liners, EN + AR | same six, same order, same words (EN + AR) | Same |
| Under the box | "Something else? Suggest an Event" link inside the box | full-width outlined **Request an Event** button under the box | **Intended difference** (Zeeshan: "we need a Request an event button"); "Something Else" is a choice in the form |
| Past | "Past Events (1)" accent line, closed; opened shows the past card | "Past Events (2)" (two past events in the fixture), closed; opened shows both cards, ended one first | Same (count is the fixture's) |

Not EVL differences (the page frame changed on `main` after the mockup was drawn, the same on every screen): the header
lockup (HDR: ring + "Commons / Jubail Island", the notifications bell), the module heading icon beside "Events", and
the bottom bar showing every module (the mockup's sample config had Events only). In the full-page captures the fixed
bottom bar is drawn over the middle of the page (a capture artefact: it sits at the bottom of the phone screen).

No row difference from B. Row 7 Events half: PASS.

## Commons home "What You Can Do Here": `home-before-{en,ar}.png` (main) vs `home-after-{en,ar}.png` (feat/evl)

The box's CSS moved from `assets/home.css` to `assets/app.css` (EVL block); the markup is unchanged on this branch
(`landing.js` moves onto `jcExplainHtml` only with shared change S4, output identical).

| Language | before md5 | after md5 | Same? |
|---|---|---|---|
| EN | `0afc20c4afe06a184dbc8ba099ce4067` | `0afc20c4afe06a184dbc8ba099ce4067` | Pixel-identical |
| AR | `c24333995ebbb316f8bdf25cab7d67a1` | `c24333995ebbb316f8bdf25cab7d67a1` | Pixel-identical |

`home-v2.spec.js` passes (Mac mini, Chromium mobile, 2026-12-23). Row 7 home half: PASS.
