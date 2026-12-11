# WSH — Share to WhatsApp (event screens) — review, 2026-12-11

Scope: organizer **Share** button on the event page → **Share to WhatsApp** window (EN + AR message, Tell the
Community Group when `links.whatsapp` is a group invite, Send on WhatsApp); the WhatsApp share block promoted to
shared (`jcWaShareHtml` / `jcWaShareWire`, `.wamsg` in `app.css`) with Pets and Cats switched to it; a shared event
link opened signed out / not a member returns to that event. Contract: `docs/plans/WSH-contract.md`.
Tier: **2 (screen logic)** — no schema, RPC, server auth or PII change; `assets/api.js` (`jcSafeNext`) untouched.

## Reviewers

| Reviewer | Head | Result |
|---|---|---|
| code-reviewer | 5ebdc46 | 0 critical / 0 high · 1 medium · 4 low |
| code-reviewer (re-review of the fix) | dacce78 | 0 critical / 0 high; medium fixed, no side effects on other windows |
| UI design review (`ui-design-review:ui-review`, against `docs/design.md`) | screenshots of 5ebdc46 + the app.css fixes | 0 must fix · 1 should fix · 3 nice to have |

## Findings and disposition

| # | Source | Severity | Finding | Disposition |
|---|---|---|---|---|
| 1 | code review | Medium | `dialog.sheet .acts` repeated the body of `.jcpage .acts` (a second copy of the button-row rule, design.md §10) | **Fixed** (dacce78): one rule `.jcpage .acts, dialog.sheet .acts{…}` + a margin-only `dialog.sheet .acts` |
| 2 | code review | Low | No test proved an organizer-typed title with markup stays text | **Fixed** (dacce78): `events-share.spec.js` "code review L: …" (`<img onerror>` title → shown as text, no `img`, nothing runs) |
| 3 | code review | Low | The link uses `location.origin`: shared from a preview URL it would carry the preview host | **Accepted**: organizers use commons.ae; a preview link still opens the same event |
| 4 | code review | Low | An open Share window isn't redrawn by the event-day refresh (a state change while it's open keeps the old line) | **Accepted**: the text is rebuilt on every open; the window is opened just before sending |
| 5 | code review | Low | `whatsappUrl()` and `jcWaGroupOk` overlap | **Accepted**: predates WSH; the group button uses the stricter `jcWaGroupOk` |
| 6 | UI review | Should fix | The English title wraps to two lines for organizers (Share takes width) | **Accepted**: organizers only, nothing cut off, the map still fits (`events.spec.js:665` passes); an icon-only button would break "the label names the action" |
| 7 | UI review | Nice to have | The window's help line says "pick the community group" also when the group button is there | **Deferred**: Jubail has no group link today (`links` is `{}`); revisit when one is set |
| 8 | UI review | Nice to have | Send on WhatsApp is a ghost button even when it's the only action | **Accepted**: same as Pets and Cats (consistency) |
| 9 | UI review | Nice to have | Share / Admin are ~34px tall (under 44px) | **Accepted**: the existing Admin / language button size app-wide, not new here |
| 10 | build | — | Share `<button>` was shorter than the Admin link (buttons don't inherit the page line-height) | **Fixed** (5ebdc46): `.evtitle button.adminbtn{font-family:inherit; line-height:inherit}`; screenshots show equal heights |
| 11 | build | — | The Arabic half of the message laid out left-to-right in the box (colon on the wrong side) | **Fixed** (5ebdc46): `.wamsg` `unicode-bidi:plaintext; text-align:start` — each paragraph takes its own direction; Pets page byte-identical before / after |
| 12 | full suite | — | WebKit `cats.spec.js:1057` (CC-5 vet visit, focus after tap) fails every local run — **also on `main` 9ecc8bb** (run in a detached worktree), so not from WSH | **Deferred**: ROADMAP "Watch" line added |

## Tests

- Full local suite once (all projects), head 5ebdc46: **1,856 passed, 1 failed (finding 12, fails on main too), 5 skipped**.
- After dacce78: `events-share` + `pets` + `cats-reports` (all projects) **238 passed**; design-guard OK; repo-rules OK.
- New tests fail on the old code: the Cats box test measures `none` / `normal` on main (run there); `events-share.spec.js` exercises code that doesn't exist on main.

## Screenshots looked at (iPhone 13, `/shot`)

Event page as organizer EN + AR, before / after (Share beside Admin, same height; the EN title wraps, not cut; the
map fits) · Share window EN + AR vs Map Labels window (same window; Arabic paragraph right-to-left) · Cats report
thank-you before (no box) / after (dashed box) · Pets Luna full page before / after (byte-identical).

## Plan conformance

All Prior Art rows (8), Screens to match rows (3) and Done when rows (9) **FOLLOWED** (code-reviewer, with file:line
evidence). One duplicate found (finding 1) — fixed. Contract changes after the intent check: Proof and Pass/Fail
cells only.

## Ride-along: HCL row 3 post-merge proof

`curl -sI https://commons.ae/admin/` on 2026-12-11 (after the HCL deploy): `x-frame-options: DENY` and
`content-security-policy: frame-ancestors 'none'` — both still sent.

## Evaluator

### Round 1 (interim), head dacce78, contract 3f8386d2

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | PASS | 3 "row 1" tests in 327 passed; after-event-org-en.png |
| 2 | PASS | 3 "row 2" states + no-Arabic-title, exact `toBe` |
| 3 | PASS | "row 3" href / target / rel |
| 3b | PASS | "row 3b" group invite (first, href, rel, clipboard, confirmation) + wa.me + no link |
| 4 | PASS | 3 "row 4" tests |
| 5 | PASS | 2 "row 5" tests; `api.js` not in the diff |
| 6 | PASS | pets.spec unchanged, cats-reports only added lines, new box test; before / after shots |
| 7 | PASS | EN + AR before / after, Share vs Map Labels, `events.spec.js:665` |
| 8 | PASS | "row 8" + looks-pins + cats IM-4 map key + Escape test |

PASS 9 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → NOT READY (interim round; ready for the final round)
EVALUATOR: NOT READY head=dacce7816cfbcd7b72d72401550391391dc33c40 contract=3f8386d2

### Round 2 (final), head 526a062, contract 3f8386d2

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | PASS | `events-share.spec.js:43` ×3 roles in 327 passed (mobile) |
| 2 | PASS | `:61` ×3 states exact `toBe`; `:70` no Arabic title |
| 3 | PASS | `:86` href / target / rel |
| 3b | PASS | `:97` group invite; `:113` ×2 wa.me / no link |
| 4 | PASS | `:121`, `:128`, `:134` |
| 5 | PASS | `:140`, `:149`; `api.js` diff empty |
| 6 | PASS | pets.spec not in diff, cats-reports only appended; box test dashed/pre-line vs none/normal on main; Pets before/after identical but for the port |
| 7 | PASS | EN + AR before/after; Share window vs Map Labels; `events.spec.js:665` |
| 8 | PASS | `:160` + looks-pins map-key tests + cats IM-4 map key + `events.spec.js:1164` |

PASS 9 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY. CI on PR #40 (head 526a062): all 13 checks pass, including e2e-webkit (3 shards).

Code reviewer's last line (re-review of dacce78; nothing outside `docs/` changed after it):
CODE-REVIEW quoted: critical=0 high=0 head=dacce7816cfbcd7b72d72401550391391dc33c40

### Round 3 (final), head 1faaa07 (after merging main: #39 EAL), contract 3f8386d2

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | PASS | `events-share.spec.js:43` ×3 in 327 passed (mobile) |
| 2 | PASS | `:61` ×3 exact `toBe`; `:70` |
| 3 | PASS | `:86` |
| 3b | PASS | `:97`; `:113` ×2 |
| 4 | PASS | `:121`, `:128`, `:134` |
| 5 | PASS | `:140`, `:149`; `api.js` not in the branch diff |
| 6 | PASS | pets.spec unchanged; box test dashed/pre-line vs none/normal on main; Pets identical but for the port; Cats before/after |
| 7 | PASS | `events.spec.js:665`; EN + AR main vs branch; Share window vs Map Labels |
| 8 | PASS | `:160`, `cats.spec.js:2238`, `events.spec.js:1164`, looks-pins |

PASS 9 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY. Round 2's READY (head 526a062) went stale when main moved 8 commits (#39); main was merged in (ROADMAP rows 4/5 conflict, both kept).

Code review of the merge commit 1faaa07: the non-docs diff from dacce78 equals #39's change; `jcSafeNext` still has the events rule WSH relies on; 0 critical / 0 high.
CI on 1faaa07: all 13 checks pass (incl. e2e-webkit ×3).

## Merge evidence
TIER: 2
EVALUATOR: READY head=1faaa07e839540d0446311cd33a75ef8c6f837fb contract=3f8386d2
CODE-REVIEW: critical=0 high=0 head=1faaa07e839540d0446311cd33a75ef8c6f837fb
