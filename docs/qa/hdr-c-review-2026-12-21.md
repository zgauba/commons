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

Tests: `hdr-c.spec.js` (new), `shell.spec.js`, `home-v2.spec.js` updated; row 9 specs (ntb-header, ntb-bell, home-v2, landing, shell, section-names, role-notice, help, hlp-links, hlp-help, strings-parity, a11y, button-case, home, admin) 384 passed on Chromium mobile before the review fixes; hdr-c + shell (35) re-run after.
Screenshots (EN + AR, `/shot`): `docs/qa/hdr-c/` (hub organizer, hub resident, Settings bottom bar). Full-page shots show the fixed bottom bar overlapping mid-page.
