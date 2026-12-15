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
