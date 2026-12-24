# FRM-c — shared changes (for Zeeshan's review; applied at integration)

FRM-c adds lines only inside its own marked blocks. Blocks it needs on `main` before it builds (the batch's markers PR):

| File | Protected? | Block |
|---|---|---|
| `commons/assets/strings/frm.js` | owned by the FRM lanes (FRM-b, FRM-c and FRM-d all add here) | `/* === FRM-c (module intro) additions === */` inside `Object.assign(JC_STRINGS.en, …)` and again inside `Object.assign(JC_STRINGS.ar, …)` |
| `commons/assets/app.css` | yes | `/* === FRM-c (module intro) additions === */` after the explainer box rules |
| `commons/assets/blocks.js` | no (shared helpers; block avoids clashes with other lanes) | `/* === FRM-c (module intro) additions === */` after `jcExplainHtml` |
| `tests/e2e/specs/stub.js` | yes | `// === FRM-c (module intro) additions ===` inside `stubBackend`, after the `NET_TRACKER` init script |

Module files (`events.js`, `bookings.js`, `marketplace.js`, `pets.js`, `cats.js`, `community.js`) are not protected:
FRM-c adds one call after each main screen's `jcModHead(...)` line. FRM-b edits organizer screens in some of the same
files; the two lanes touch different functions.

## S1 — test stub: every intro seen by default (stub.js, protected)
- Where: `stubBackend`, right after `await page.addInitScript(NET_TRACKER);`
- Add: unless `opts.intro === true`, an init script that sets `jc_intro_<key>` = "1" for the seven keys.
- Why: without it every existing spec that opens a module main screen with empty storage would see the intro and
  shift the screen (row 10). FRM-c's own tests pass `{ intro: true }`.
- Proof: contract row 10 (existing specs pass unchanged) and row 1 (the loop sees the intro with `intro: true`).
- This is an addition inside the FRM-c block only if the markers PR placed the block there; otherwise applied here.
- **Status 2026-12-23: applied inside the FRM-c block** (the markers PR placed it right after the NET_TRACKER init script); nothing for review. S2 (architecture.md) and S3 (RCN marker, read as `data-jc-prompt` presence) remain for integration.

## S2 — `docs/architecture.md` closeout (protected)
- Frontend layer: one line — "FRM-c: one-time module intro (`jcIntroHtml` in `blocks.js`), seen flags
  `jc_intro_<key>` in the phone's storage, no server data."

## S3 — RCN interface (coordination with the RCN lane, no FRM-c edit to RCN code)
- Proposed marker: while its re-consent prompt is open, RCN sets the attribute `data-jc-prompt` on `<html>`
  (`document.documentElement`) and removes it when the prompt closes.
- FRM-c: draws no intro and writes no flag while that attribute is present on the page view.
- If RCN's plan picks a different marker, FRM-c's row 5 proof uses that one (re-agreed line, equivalent).


## Integration 2026-12-24
S2 and S3 accepted by Zeeshan 2026-12-24. S2 applied to `docs/architecture.md` (frontend layer, after the FRM-a line). S3: no edit; `blocks.js` checks `data-jc-prompt` and RCN-b (#200) sets it, proven by `rcn.spec.js`.
