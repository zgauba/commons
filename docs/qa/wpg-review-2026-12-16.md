# WPG review — 2026-12-16
Scope: Notifications grouped by module with an all switch per module (`commons/home/home.js`, `home.css`, `strings/wp.js`, `push-groups.spec.js`, selector narrowing in `push.spec.js`). Tier 2. Contract: `docs/plans/WPG-contract.md`.

## code-reviewer (two rounds)
| Round / head | Finding | Severity | Disposition |
|---|---|---|---|
| 1 / fc0abac | A demoted organizer's stored `event_todo` is sent back with every toggle and the server refuses the whole save (pre-existing; the heading switch makes it likelier) | Medium | Fixed in 0d96853: organizer kinds the person can't choose are dropped before saving; new spec "a demoted organizer's stored organizer kind is not sent back" |
| 1 | "Some on" not linked to the heading switch | Low | Fixed: `aria-describedby` on the switch |
| 1 | `<h3>` inside a `<span>` | Low | Fixed: wrapped in a `div` (the outer `.nm` span still holds a div: cosmetic, accepted) |
| 1 | Second-module test patches the global `PUSH_MODULES` | Low | Accepted (works while home.js is a classic script; documents the data-driven claim) |
| 2 / 0d96853 | Fixes verified; plan conformance rows 1-6 all FOLLOWED; nothing new | Low (nesting, accepted) | Accepted |

Plan conformance: rows 1-6 FOLLOWED (REUSE `.shellrows` rows, REUSE `jc_push_prefs_set` unchanged, strings in `strings/wp.js`, no protected file touched).

## Tests
Local (Chromium): push-groups, push, home, shell, strings-parity, button-case, a11y, section-names: 143 passed (own run), 162 passed (evaluator's run). CI: e2e + e2e-webkit green on 0d96853.
Screenshots looked at: `docs/qa/wpg/notifications-en.png`, `notifications-ar.png` (EN and AR, phone width).

## Evaluator
Round 1 (final), HEAD 0d96853, contract b03b856c: PASS 6, FAIL 0, DEFERRED 0, HUMAN 0 -> READY.

## Merge evidence
TIER: 2
EVALUATOR: READY head=0d9685338e823743e1ce8ffff08c62a31ee8ebe2 contract=b03b856c
CODE-REVIEW: critical=0 high=0 head=0d9685338e823743e1ce8ffff08c62a31ee8ebe2
