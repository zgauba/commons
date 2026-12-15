# MKL review — My Listings, labelled Buy & Sell filters, Bottom Bar anchor — 2026-12-15

PR: zgauba/commons#70 · branch `fix/mk-labels-bar-anchor` · contract `docs/plans/MKL-contract.md` · **Tier 2 (screen logic)**

## Scope

- `commons/assets/strings/mk.js`: `mk_tab_mine` "Mine" → "My Listings" (EN); type legend "Show" → "Type" (AR النوع).
- `commons/assets/strings/hv2.js`: For You lines say "Marketplace → My Listings"; AR "السوق ← إعلاناتي" (was خاصتي, which didn't match the AR tab).
- `commons/assets/api.js`: `jcChipsHtml` gets an opt-in `legend: true` (fieldset + visible legend); `commons/marketplace/marketplace.js` uses it for categories.
- `commons/assets/landing.js`: the Commons home link becomes `home/?tab=account#bar`. `commons/home/home.js` `wireShell` scrolls `#shellSec` into view once and drops the fragment. `home.css` adds `scroll-margin-top: 12px`.
- `commons/assets/strings/hv2.js`: The Community's "What You Can Do Here" line → "…and get directions, helpful contacts, and other community info." (EN + AR; Zeeshan, same session, added as contract row 5).
- `docs/design.md`: the `legend` option, and the rule "two filter rows → `legend: true`"; the accessibility row says how such groups are named.
- Tests: new `home.spec` "#bar" test (fails without the fix: the section starts 557px down); `marketplace.spec` asserts the legends; `home-v2.spec` asserts the For You lines in EN and AR; tab-text expectations updated.

## Tests

| Run | Result |
|---|---|
| Affected specs, mobile (before review) | 136 passed |
| Full local suite, all projects (mobile + webkit), once | 2212 passed, 5 skipped (strings-parity is Chromium-only by design), 0 failed, 9.8 min |
| New `#bar` test without the fix (home.js stashed) | failed as intended: `#shellSec` top 556.8px, expected < 40 |
| New `#bar` test with the fix, mobile + webkit | 2 passed |
| `home-v2.spec` Marketplace + MKL tests after round 1 | 7 passed |

## Screens looked at

- Buy & Sell, EN, before: "Show" above the type row; no visible label on the category row, so two pressed "All" pills.
- Buy & Sell, EN and AR, after: "Type" / "Category" and النوع / الفئة, each above its own row. Borrow shows "Category" above its single row.
- My Home → Account opened at `#bar`, after: "Bottom bar and start page" at the top with a 12px gap, and its rows and Save button on screen.

## Code review (code-reviewer, head 7d8f016)

| Severity | Finding | Disposition |
|---|---|---|
| Low | `api.js` `legend: true` branch repeats the fieldset / legend markup that `jcPillsHtml` builds | **Accepted.** The two aren't interchangeable: chips need `.filters`, per-pill ids, counts and `multi`. Three lines, documented in design.md |
| Low | `?tab=<other>#bar` keeps the fragment until the Account tab is opened | **Accepted.** No link produces it. Tab switches rewrite the URL through `jcSetUrl`. `#feedback` already behaves the same way |
| Low | design.md accessibility row still said `role=group` only | **Fixed** (8da4c32) |

0 critical, 0 high.

## Plan conformance

No plan: three small fixes asked for in session. The contract covers them. The intent check came back PASS (contract 03b5db1e, session 7c9cbb01).

## Evaluator

### Round 1 (interim), HEAD 8da4c32, contract 57bc9a8e — NOT READY

| # | Check (short) | Verdict | Evidence (short) |
|---|---|---|---|
| 1 | Tab "My Listings" / إعلاناتي; the Commons home lines match | FAIL | Tab proved (126 passed, sweep pictures). No proof named for the For You lines |
| 2 | Type / Category labels, Borrow labelled | PASS | marketplace.spec:166 legends; its own sweep pictures EN / AR / Borrow |
| 3 | `#bar` lands on the Bottom Bar section | PASS | home.spec:235; home-v2 href; its own `/shot` |
| 4 | Full local suite + CI | FAIL | Not run by the evaluator (the brief limited it to mobile specs on a low-memory machine); CI not yet run |

Fixes: #1 `home-v2.spec` now asserts both For You lines in EN and AR (re-agreed, self: proof added). #4: the final round runs the full suite itself with fewer workers.

### Round 2 (final), HEAD 30ef0cd, contract 5b312921 — NOT READY

| # | Check (short) | Verdict | Evidence (short) |
|---|---|---|---|
| 1 | My Listings tab + the Commons home lines | PASS | Full run, mobile + webkit; home-v2 EN + AR line assertions; sweep pictures |
| 2 | Type / Category labels | PASS | marketplace.spec "browsing"; pictures EN / AR / Borrow |
| 3 | `#bar` landing | PASS | home.spec "#bar"; home-v2 href; its own `/shot` |
| 4 | Full local suite + CI | FAIL | Its own run (`--workers=2`): 2240 passed, **1 failed**: [webkit] cats.spec.js:1082 CC-5, `toBeFocused()` on a clicked checkbox. CI green on 30ef0cd |
| 5 | The Community explainer copy | PASS | home-v2 EN + AR assertions |

Fix (not a dispute): the CC-5 line asserted that a *clicked* checkbox has focus, which depends on the browser (WebKit often doesn't focus a clicked checkbox). Its purpose (D9) is "the vaccine box shows in place, no redraw". It now tags the checkbox node before the ticks and asserts the same node is still there and ticked (3ce8b5f). 10/10 with `--repeat-each=5` on mobile + webkit. Code review of the fix: 0 findings.

### Round 3 (final), HEAD 3ce8b5f, contract 5b312921 — READY

| # | Check (short) | Verdict | Evidence (short) |
|---|---|---|---|
| 1 | My Listings tab + the Commons home lines (EN + AR) | PASS | Full run; marketplace / borrow / moderation tab tests; home-v2:137 and :151 MKL Arabic; sweep 003 (EN), 005 (AR) |
| 2 | Type / Category labels (EN + AR), Borrow labelled | PASS | marketplace.spec:166; sweep 003, 005, 002 |
| 3 | `#bar` lands on the Bottom Bar section; fragment dropped | PASS | home.spec:235 mobile + webkit; home-v2:194 href; `/shot` bar-en.png |
| 4 | Full local suite + CI | PASS | `--workers=2`: 2241 passed, 5 skipped (strings-parity on webkit), 0 failed (11.0 min); every CI check passed on 3ce8b5f = HEAD |
| 5 | The Community explainer copy (EN + AR) | PASS | home-v2:194 and :242, mobile + webkit |

PASS 5 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY. Re-agreed rows: #1 tighter (self), #5 tighter (self). Possible flakes: none.

## Evaluator disputes

None.

## Code reviews after the first

| Head | Scope | Result |
|---|---|---|
| 30ef0cd | For You / explainer assertions, the copy change | 0 findings, approve |
| 3ce8b5f | cats.spec CC-5 no-redraw check | 0 findings: still fails on a redraw; stronger than the focus check |

## Merge evidence
TIER: 2
EVALUATOR: READY head=3ce8b5f2050ea9f74a9146e1f472daee4df25dfb contract=5b312921
CODE-REVIEW: critical=0 high=0 head=3ce8b5f2050ea9f74a9146e1f472daee4df25dfb
