# HDR-c review — 2026-12-21

Tier: screen logic (suite once + CI + code-reviewer). Reviewer: `code-reviewer` on the uncommitted diff of `feat/hdr-c`.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | HIGH | A pre-HDR resident bar (no marker, `known` lacks `admin`) who later becomes an organizer got Organizer twice (known rule + legacy append) | **Fixed** (`jcShell` dedupes in the legacy branch); test "pre-HDR resident bar … ONE Organizer button" |
| 2 | MEDIUM | `saveShell` re-spliced a stale `admin` from the old bar into a resident's saved tabs | **Fixed** (`k !== "admin"` in the keep-in-place loop) |
| 3 | MEDIUM | A marker-saved full bar of 4 drops a newly granted Organizer (bar full) | Accepted: the bar is full by the person's own choice; the hub tile and Settings still offer it |
| 4 | LOW | Odd-tile centring not asserted in Arabic | Accepted: CSS is direction-symmetric (`justify-self:center`); AR screenshot `hub-resident-ar.png` looked at |
| 5 | LOW | Signed-out picker draws its own module list (landing.js ~L103) | Not the Explore tiles; out of row 7 |
| 6 | LOW | `renderHub` wrapper redraws tiles once more | Listed in `docs/plans/HDR-shared-changes.md` for integration |

Tests: the new cases live in the files the contract names: `home-v2.spec.js` (row 7), `shell.spec.js` (row 8), `hlp-help.spec.js` (row 11); `hdr-c.spec.js` was removed (nothing was left that no named file covers); row 9 specs (ntb-header, ntb-bell, home-v2, landing, shell, section-names, role-notice, help, hlp-links, hlp-help, strings-parity, a11y, button-case, home, admin) 384 passed on Chromium mobile before the review fixes; hdr-c + shell (35) re-run after.


## Row 10 (tiles + bar part): side by side, 375 and 320 px, EN + AR (`docs/qa/hdr/`)
`new-*` = this branch, `today-*` = origin/main, same stubs, same viewport. Files: `{new,today}-{hub-resident,hub-organizer,settings-bar}-{en,ar}-{375,320}.png` (24 pictures). Looked at the 375 EN/AR and 320 AR ones.
| Pair | Today | New | Matches? |
|---|---|---|---|
| Hub, resident, every module on | 7 tiles: Events, Bookings, Pets, Cats, Marketplace, Borrow, Community; last tile alone at the start edge | Events, Bookings, Marketplace, Borrow, Pets, Cats, Community; the last tile centred, same width, in EN and AR (also at 320) | Yes: same tile, new order, odd-count centring |
| Hub, organizer, scrolled to the last tile | no Organizer tile | 8 tiles, Organizer last, pairs up with The Community (no centring); the Organizer tile sits above the fixed bar | Yes |
| Settings → bottom bar, organizer | Organizer as a fixed "Always shown, before My Home" line, "up to 3" | Organizer an ordinary row with switch and arrows, "up to 4", only My Home fixed; the bar shows Commons · Bookings · Events · Organizer · My Home (AR mirrored, label «التنظيم») | Yes |
Design-guard CI: green, baseline unchanged. Header/lockup pairs of row 10 belong to HDR-b.
