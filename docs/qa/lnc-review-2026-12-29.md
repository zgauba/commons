# LNC review: a soft colour on the night events' cards in light (2026-12-29)

Tier 1 (cosmetic): CSS and tests only, no reviewer agent. Contract: `docs/plans/LNC-contract.md`.

- **What changed:** in light, the Events list cards of Halloween, Haq al Laila and Holiday Lights have a pale wash of their own colour (`--jc-wash` in `tokens.css`), used in one rule in `events.css`. Dark, the other looks and the event pages are untouched.
- **Pictures looked at:** `docs/qa/lnc/1-before-after-dark.jpg`, `docs/qa/lnc/2-arabic-past-small.jpg` (Arabic, past events, 320 px, labels). The bottom bar across the middle of some pictures comes from the full-page screenshot, not the app.
- **Contrast on the washes:** lowest 4.88 (Halloween's own colour), grey date line 5.09 or more.
- **Tests on the Mac:** 13 of 13 affected tests pass (Chromium and WebKit); on the old colours the 5 that cover this change fail. Full suites: GitHub.

## Recorded for zgauba/commons#253 (RB3-c), after its merge
- Row 15: Zeeshan accepted the pictures with "merge", 2026-12-29.
- Row 16: Pass. commons.ae serves all four changed files of `cd887f92`; live screenshots of the Events list (English light, Arabic dark), an event's List tab and Sign Up, with invented data, were looked at and sent to Zeeshan. No page errors.
