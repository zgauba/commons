# INB-b code review — 2026-12-19

Tier: screen logic (`/ship-pr` 1b) → `code-reviewer` agent. Reviewed commit 3c2f498 (`feat/inb-b-app`, diff vs `origin/main`).
Contract: `docs/plans/INB-contract.md` rows 6–8. Verdict: APPROVE — Critical 0, High 0, Medium 1, Low 4.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | The race guards (`inb.busy` / button disabled, `inb.gone` + `inbGone`) had no test that fails if they break: no double tap, no stale re-read, no language switch mid-call | **Fixed.** `inbBackend` can hold a dismiss and a read (Promises, no sleeps); new tests "a double tap sends one call; the button stays disabled across a language switch mid-call" and "a re-read answered before the dismiss landed does not bring the card back". Both checked to fail with `inbGone` returning false and the busy-disabled render removed, then restored |
| L1 | Low | Arabic aria-label didn't contain the visible word (WCAG 2.5.3) | **Fixed.** AR `inb_seen_aria` = "اطّلعت: {t}"; spec asserts it |
| L2 | Low | Focus target captured as an index goes stale when two dismisses overlap; focus moved even if the person had moved on | **Fixed.** Next card captured by its link (`href`); `inbFocus` acts only while focus is in the list or on the page body |
| L3 | Low | A failure message outlived the item version it failed for | **Fixed.** `inb.err[key]` stores the stamp; the message shows only for that stamp; test "a failed Seen ✕ error belongs to that version" |
| L4 | Low | `x.note` not passed through `fyStr` | **Fixed.** |

Checked and fine (reviewer): one call per tap; `inb.gone` `<=` stamp compare incl. the epoch stamp; XSS (every server value through `esc()`, kind whitelisted, focus lookup by `getAttribute` not selector); L5 `replace("<li", "<li hidden")` + `[hidden]{display:none !important}`; v1 answers unchanged; RTL mirroring; no sleeps / tautologies.

Tests after fixes: `inb.spec.js` 17/17 (Chromium mobile); affected set (inb, home-v2, fym, ahs-foryou, home, strings-parity, button-case, landing, role-notice) 139/139 before the fixes; full mobile suite at the end (see PR).
Screens looked at: `docs/qa/inb/en-folded.png`, `ar-folded.png`, `en-updated.png` beside `docs/qa/fym/en-folded.png` / `ar-folded.png`: same card look; Seen ✕ is the Show N More ghost button, beside the card, never a chip, nothing touches; mirrored in Arabic. News cards are narrower than To do cards by the button's width (by design: the button is outside the link).
