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

## Evaluator

### Evaluator — WP-b, round 1 (final), 2026-12-16, HEAD c5e1f29, contract b6445f0b

| # | Check (short) | Verdict | Evidence (abridged from the evaluator's report) |
|---|---|---|---|
| 1 | Section below the bar; states (a)–(d) + no key; disclosure before any tap; nothing asked or registered on load | HUMAN | Re-agreed (self) judged **weaker**: the kinds no longer "deleted on Turn Off / Sign Out" (they stay on the account; the old wording promised a deletion the server doesn't do). New proof PASS: (a)–(d) + no-key ✓, counts [0,0], full EN disclosure; AR then asserted by 2 substrings only (since tightened to the full AR text, see below) |
| 2 | Turn On order, options, RPC args; on-state; refused; RATE_LIMITED | HUMAN | Same weaker re-agreement. New proof PASS (seq, updateViaCache, key bytes, p_lang en / ar, refused, RATE_LIMITED) |
| 3 | Kinds | PASS | push.spec.js kinds, admin scopes, Events off, failed save, bar draft ✓ |
| 4 | Re-sync, key rotation, silent RATE_LIMITED, Turn Off | PASS | push.spec.js ✓ |
| 5 | Sign Out (both pages), 3 s cap, no subscription | PASS | push.spec.js ✓ (cap test 3.6 s) |
| 6 | sw.js | PASS | sw.spec.js 13/13; fail-before in its own worktree: 13 failed (ENOENT) |
| 7 | No regressions; update.js unchanged; CI | PASS | 169 passed locally; CI run 49746388658 success on c5e1f29 (Chromium + WebKit shards). Note: the Check names `commons/update.js`; the real file is `commons/assets/update.js`, also unchanged |
| 8 | Looks like the bar section, EN + AR | PASS | its own screenshots (not the builder's) |
| 9 | VAPID keys in Vault | HUMAN | Zeeshan's click-by-click steps |
| 10 | Real devices | HUMAN | post-merge, after row 9 |
| 11 | Post-merge: sw.js served | DEFERRED | production URL |

PASS 6 · FAIL 0 · DEFERRED 1 · HUMAN 4 · CI-LATER 0 → NOT READY
`EVALUATOR: NOT READY head=c5e1f292584ec72af33f8b41a6de4c3541ca16d0 contract=b6445f0b`

After round 1 (builder): the (d) test now asserts the full Arabic disclosure (`DISCLOSURE_AR`), closing the gap the
evaluator noted on row 1's Proof. No Check cell changed.

### Evaluator — WP-b, round 2 (final), 2026-12-16, HEAD b9b191a, contract c30e4fcd

After Zeeshan's "accept both WP-b items" (relayed) and the merge of origin/main (#82; branch merged, not rebased: force
push is blocked).

| # | Verdict | Evidence (abridged) |
|---|---|---|
| 1 | HUMAN | weaker re-agreement (disclosure); new proof FAIL: no test for the non-iPhone "blocked" text → **added** in 06ff39c ("(c) permission denied on Android / desktop"), 27/27 push.spec pass |
| 2 | HUMAN | weaker re-agreement (same); new proof PASS |
| 3–8 | PASS | push.spec / sw.spec (13, fail-before 13 ENOENT) / 169 regression specs / CI run 49750832905 on b9b191a green / its own screenshots EN + AR |
| 9 | HUMAN | VAPID keys (Check cell has no `Post-merge:` prefix) |
| 10 | HUMAN | real devices |
| 11 | DEFERRED | post-merge curl |

PASS 6 · FAIL 0 · DEFERRED 1 · HUMAN 4 → NOT READY
`EVALUATOR: NOT READY head=b9b191ab5c52fd8f594104f71828ea61f3b65e8a contract=c30e4fcd`

Code re-reviews: b9b191a APPROVE 0/0 (merge resolution keeps #82's removal and `jcPushForget`); 06ff39c (test only)
APPROVE 0/0.
Local after the merge: 11 affected specs 208 passed (Chromium); push.spec 27 passed after 06ff39c.

CI on 7a814be: `e2e-webkit shard 3` failed once: "Sign Out on My Home" read sessionStorage (`page.evaluate`) while
Sign Out was navigating ("Execution context was destroyed"). **Fixed at the root** (1948712): the test waits for the
landing URL and load, then reads once (no sleep / retry); 5 × repeat locally green; code re-review APPROVE 0/0.

## Evaluator disputes

None.

## For Zeeshan

- Rows 1–2: accept the corrected disclosure wording (device data deleted on Turn Off / Sign Out / account deletion;
  chosen kinds stay on the account until changed or account deletion). The alternative is a server change (delete the
  kinds when the last device goes), which belongs to WP-c.
- Row 9: store the VAPID keys (steps in the contract). Row 10: device checks after merge. Row 11: `curl -sI` after deploy.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=b9b191ab5c52fd8f594104f71828ea61f3b65e8a contract=c30e4fcd
CODE-REVIEW: critical=0 high=0 head=194871293d2314abfb60faec197be7880992dc5d
