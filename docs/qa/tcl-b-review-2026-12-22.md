# TCL-b review note: browserless tests run on Chromium only (2026-12-22)

Tests + Playwright config only. Split out of TCL (#174) because CI rule R9 refuses any added `.skip`.

- 21 test lines (27 tests, loops included) that never open a page get `{ tag: "@nobrowser" }`: `button-case`, `sw`,
  `strings-parity`, `test-server` (whole files), `section-names:18`, `hdr-lockup:23, :37`, `hlp-help:63, :73, :249,
  :587`, `app-manifest:17, :36, :92`.
- `playwright.config.js`: the WebKit project gets `grepInvert: /@nobrowser/`. Chromium (`mobile`) is unchanged and
  still runs them.
- Proof: `--list` WebKit 1,650 → 1,623 tests, Chromium 1,650; `--grep @nobrowser` on Chromium: 27 passed.
- Saving: about 21 s of WebKit worker time per run (measured 2026-12-22, 50 tests incl. already-skipped).
- Gate file (`playwright.config.js`): needs Zeeshan's typed "merge".

Update (same day): folded into #174 (#175 closed). The intent check found five browserless tests the first tagging
pass missed (titles containing "page": hdr-lockup :23, :37; hlp-help :63, :249; app-manifest :92). Now 32 tagged:
WebKit `--list` 1,650 → 1,618; Chromium 1,650; `--grep @nobrowser` on Chromium: 32 passed.
