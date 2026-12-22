# HDS2 — contract: no flash of the old header before the stacked logo

Status: agreed 2026-12-22 (Claude; intent check)
No separate plan: one tiny head script, one CSS selector change, one test. Follows HDS (`docs/plans/HDS-contract.md`, #167).

Zeeshan's words (2026-12-22, after #167 merged):
> "merge zgauba/commons#167 and we need to fix the brief flash"

The flash (code reviewer's accepted Low on #167): "on first load the old header shows for a split second before the
stacked logo appears."

Root cause (confirmed by reading `commons/index.html`, `nav.js`, `landing.js`, and by holding `landing.js` in a Playwright
route): `nav.js` draws the lockup as soon as it loads; `landing.js` loads after it (after `api.js`, `push.js`) and only
then unhides `#picker` (synchronously when no session is stored). The HDS CSS is keyed on
`header:has(~ #picker:not([hidden]))`, so any paint between the two scripts shows the HDR-b lockup (36 px ring beside
"Commons"), then it jumps to the stacked hero. The tagline is empty until `landing.js` fills it with the signed-out
line, so its text never switches; it only appears.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **No old header before the stacked logo, signed out.** With no stored session, from the first paint the signed-out home's header is already the stacked hero (ring 88 × 88 centred within 1 px, "Commons" 44 px under it, ? / language row on the end edge) while `#picker` is still hidden, i.e. before `landing.js` has decided; the tagline is never anything but empty or the signed-out line | new e2e `hds2-flash.spec.js`: `landing.js` held in a route, `#picker` asserted hidden, then ring size and centre measured, EN + AR at 375 px; the same spec fails on `origin/main` (ring 36 px), run recorded in `docs/qa/hds2-review-2026-12-22.md` | PASS: row 1 EN + AR green (Chromium locally at 64aa67f, WebKit on the Mac mini at 1a51da1, CI run 51019661957 at 1a51da1); with `home.css` + `index.html` at origin/main both fail (ring 36 not 88, not centred, "Commons" 21px), recorded in the review note |
| 2 | **Signed-in people see no change and no reverse flash.** With a stored session (`sb-…-auth-token` in localStorage), the header stays the HDR-b lockup (ring 36 px) while `landing.js` is held and after the hub shows | `hds2-flash.spec.js` stored-session case; existing `hds-landing`, `landing`, `hdr-lockup`, `hlf-help` specs green (Chromium locally, WebKit on the Mac mini, full suite in CI) | PASS: row 2 green (same runs; passes on main too, as it should); hds-landing, landing, hdr-lockup, hlf-help + hds2-flash 116/116 Chromium at 64aa67f, 116/116 WebKit at 1a51da1; CI full suite Chromium + WebKit green at 1a51da1 (run 51019661957) |
| 3 | **Looks right.** One before / after pair of the in-between state at 375 px EN, looked at; nothing new stored (the head script only reads localStorage key names, writes nothing), no inline script (CSP `script-src 'self'` kept), no copy change | `docs/qa/hds/hds2-{before,after}-375-en.png`; diff | PASS: both looked at (before: small ring beside "Commons"; after: 88 px ring over 44 px "Commons", centred); `so-early.js` reads key names only; external `<script src>`; no strings change |

Decided (Claude): **how** — `commons/assets/so-early.js`, loaded synchronously in `<head>` (the meta CSP blocks inline
scripts), adds class `jc-so` to `<html>` when no localStorage key ends in `-auth-token` (the same test as `landing.js`
`hasStoredSession`). The HDS selectors also match `.jc-so header:has(~ #hub[hidden])`: stacked while nothing is decided,
and never once the hub shows. Known limit, accepted: a visitor whose stored token has expired is treated as signed in
until `jcState` answers, so they still see the old header for a moment (today's behaviour). The `#hub[hidden]` guard means a
visitor who starts without a token and ends on the hub (a sign-in return link) gets the HDR-b header once the hub shows.
Help pages: no Help text describes first-load behaviour; checked by grep, recorded in the review note.
