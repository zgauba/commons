# HLP shared changes (app → Help links) — review 2026-12-19

Change: applies `docs/plans/HLP-shared-changes.patch` (S1 footer Help link in `jcFooter`, S2 "More Help" under each "?" panel via
`JC_HELP_PAGE` in `nav.js`, S3 `strings/hlp.js` + one script line in 28 pages) and S4/S5 doc lines. Approved by Zeeshan 2026-12-19
("approve the Help shared changes"). Tier: screen logic (shared files on every screen) → `code-reviewer`.

## code-reviewer (head bbdc163) — Critical 0 · High 0 · Medium 0 · Low 2 — APPROVE

| # | Finding | Disposition |
|---|---|---|
| L1 | `hlp-links.spec.js` anchor check only looked for the id anywhere in the three content files, not on the target page: `events/#map` → `pets/#map` would stay green | **Fixed**: the spec now opens each linked Help page (every module on) and asserts the section element is visible there. Proved by mutation: changing `events/#map` to `pets/#map` in `nav.js` fails with `en event help/pets/#map … element(s) not found`; reverted. |
| L2 | `href="../help/..."` in the "?" panel assumes callers are one folder deep (true for all callers today: events, bookings, pets, cats, community, home, account, admin) | Accepted: comment in `nav.js` says so; no two-deep page calls `jcHelp` today. |

Reviewer also checked: footer root path from one- and two-deep pages, all 13 keys match real callers and real section ids
(EN + AR), all 28 pages that load `nav.js`/`api.js` also load `strings/hlp.js`, the button is `btn ghost` (Title Case,
no bare-element CSS), no injection path.

## Tests (Chromium mobile, local)
- `hlp-links hlp-help strings-parity button-case leg-pages cgt-gate cns-consent a11y`: 131 passed (before the L1 fix).
- `hlp-links` after the fix: 2 passed; mutation run: 1 failed as expected.
