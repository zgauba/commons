# WP-b review — service worker + Notifications section (My Home → Account) — 2026-12-16

Scope: `commons/sw.js` (new), `commons/assets/push.js` (new), `commons/assets/strings/wp.js` (new, loaded by every
page), `commons/home/home.js` (Notifications section, Sign Out, delete account), `commons/account/account.js` (Sign
Out), `tests/e2e/specs/push.spec.js`, `push-backend.js`, `sw.spec.js`, `docs/plans/WP-plan.md` (payload shape).
Contract `docs/plans/WP-b-contract.md` (intent PASS bb4101dc after Zeeshan's "Approve WP-b contract").
Tier 2 (screen logic + service worker; no schema / RPC change; device push data goes through WP-a's live RPCs).
Reviewers: code-reviewer (ced8c3c, re-review 93ee583), security-reviewer (ced8c3c).

## Tests (Chromium only, `--workers=2`, affected specs; the full suite incl. WebKit runs in CI)

| Run | Result |
|---|---|
| `sw.spec.js` (node vm, no browser) | 13 passed; fail-before with `commons/sw.js` moved away: all fail |
| `push.spec.js` (ced8c3c) | 24 passed |
| shell, home, account, feedback, button-case, strings-parity, a11y, section-names, update (ced8c3c) | 169 passed |
| push, strings-parity, button-case, home after the review fixes (93ee583) | 70 passed (push.spec now 26) |
| `git diff --quiet origin/main -- commons/update.js` | exit 0 |
| `node tests/ci/design-guard.mjs` / `repo-rules.mjs` | OK / OK (R1–R9) |

## Visual check

Side-by-side, iPhone 13 size, stubbed backend: `docs/qa/wpb/side-by-side-en.jpg`, `docs/qa/wpb/side-by-side-ar.jpg`
(reference "Bottom bar and start page" | Notifications off with Turn On | Notifications on with kinds). Same `h2`
group label, `.panel`, `.shellrows` rows with icon + bold name + `button.sw` (accent border when on), `.help` text,
message line; RTL mirrors correctly. Self-review against `docs/design.md`: Title Case buttons ("Turn On
Notifications", "Turn Off on This Device"), no new CSS, no bare-element rules, colour never the only signal (On/Off in
words), switches ≥ 44 px. Kind names were shortened after the first screenshot (three-line wrap). No new design rule.
`ui-design-review:review` was not run as a separate pass (this lane's memory limits); the comparison above is the
check.

## Code review — code-reviewer (ced8c3c): 0 critical, 0 high

| Sev | Finding | Disposition |
|---|---|---|
| Medium | `pushFail` showed "Couldn't turn on…" when Turn Off failed | **Fixed** (93ee583): per-action fallback, new `wp_off_fail` EN + AR; test "a failed Turn Off says so…" |
| Low | Focus dropped to the page after a failed Turn On / Off | **Fixed**: focus back on the button, else the state line; tests assert focus (Turn Off failure, RATE_LIMITED) |
| Low | `#pushMsg` live region is recreated with text already in it | **Accepted**: same pattern as the page's `#msg` redraws; the state line also changes visibly |
| Low | Sign Out stuck on "Working…" if `signOut()` rejects | **Fixed**: reject path restores the button and shows the network error |

Re-review (93ee583): every fix correct, nothing new, APPROVE.

Plan conformance (code-reviewer): contract unchanged between bb17026 and ced8c3c (later change = the Re-agreed line
below).

| Plan row | Plan said | Verdict | Evidence |
|---|---|---|---|
| Prior Art: section with switch rows | REUSE `#shellSec` classes + switch pattern | FOLLOWED | `.section .panel .shellrows .nm button.sw role=switch` in `pushHtml` (home.js) |
| Prior Art: install steps | REUSE `inst_iphone` / `inst_android` strings | FOLLOWED | `pushHtml` iOS branch; `bold()` hoisted so both sections share it |
| Prior Art: rpc / busy / jcT | REUSE | FOLLOWED | `rpc`, `jcErr`, `jcErrText`, `busy`, `jcT` throughout push.js / home.js |
| Prior Art: service worker | NEW, push-only | FOLLOWED | `commons/sw.js`: push + notificationclick only |
| Prior Art: strings pack | REUSE pattern | FOLLOWED | `strings/wp.js`, loaded by every page after `jwc.js` |
| Screens to match | MATCH bottom-bar settings section | FOLLOWED | side-by-side EN + AR above |
| Done when 1–8 | contract rows | FOLLOWED | push.spec.js / sw.spec.js / specs listed / screenshots |
| Done when 9–11 | HUMAN / post-merge | PENDING | Zeeshan's VAPID step, devices, curl after deploy |
| Duplication scan | — | none unplanned | kind rows parallel `shellLi` by the contract's "reuse classes" decision (no up/down buttons) |

## Security review — security-reviewer (ced8c3c): `SEC-REVIEW: critical=0 high=0`

| Sev | Finding | Disposition |
|---|---|---|
| Medium | Disclosure said the chosen kinds are deleted on Turn Off / Sign Out; `jc_push_unsubscribe` never touches `jc_push_prefs` | **Fixed** (93ee583): copy (EN + AR) now says the device row (address, keys, language, last seen) is deleted on Turn Off / Sign Out / account deletion and the kinds stay on the account until changed or account deletion. Contract rows 1 + 2 re-agreed (self) |
| Low | `jcPushForget` timing out can leave a live subscription that the next account's re-sync takes over | **Accepted** by Zeeshan (leftover-device risk, 2026-12-16); kinds start empty, so nothing is delivered until that person opts in |
| Low | Re-sync attaches an existing browser subscription to whichever account opens My Home | **Accepted** (same decision); the screen shows "On for this device" |
| Low | Delete account left the browser subscription and worker | **Fixed**: `jcPushForget()` after `jc_account_delete`, before sign-out |
| Low/Info | Open-redirect probes (`//host`, `/\host`, `javascript:`, `data:`, `blob:`), caching, XSS, secrets | No issue: origin check in both listeners; no fetch / caches / importScripts / skipWaiting; all markup escaped; no keys in the diff |

WP-a deferrals carried: `RATE_LIMITED` = retry later (Turn On message, silent re-sync); re-subscribe when this
device's row is gone (re-sync on every My Home load); what is stored disclosed on the screen before the tap; path
prefixes = contract row 10 (device check).

## Push payload (agreed with Lane C)
Unchanged: `{"title","body","url","tag"}`, same-origin `url`, generic "Commons" fallback; written in the contract and
WP-plan.md.
