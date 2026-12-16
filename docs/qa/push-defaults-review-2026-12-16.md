# Notifications: no paragraph under Turn On, kinds default ON at first Turn On — review 2026-12-16

Tier 2 (screen logic). Zeeshan 2026-12-16: "All that text under the Turn On Notifications button is unnecessary" and "Once I click turn on notifications, all of the other notifications should default to on."

## What changed
- The privacy paragraph under Turn On (`wp_disclosure`, EN + AR) is removed; the Privacy Policy (R8 legal pack) covers it.
- First Turn On of an account that never chose kinds (the server's answer to the subscribe shows this device as the only one and no kinds): every kind the person may have is saved On (`jc_push_prefs_set`). Otherwise the person's choice is kept.
- Copy: "Turned on." and "Event notifications start soon." (EN + AR); a failure message if saving the kinds fails.
- WP-plan: default ON replaces default OFF; new kinds added later start ON for people with notifications on; known limit recorded. ROADMAP: the For You "Turn on notifications" card.

## Tests (Chromium, `--workers=2`, affected specs)
push, strings-parity, button-case, home: **83 passed**.

## Code review — code-reviewer (f929ee7): 0 critical, 0 high
| Finding | Disposition |
|---|---|
| M1 the first-device check used page-load state: a choice made on another phone after the page loaded would be overwritten | Fixed: decided on the subscribe's server answer (`devices === 1`, no kinds); test "keeps a choice made on another phone after this page loaded" fails on the old code |
| L1 all-off then last device off looks like "never chose" → all back On | Accepted, recorded as a known limit in WP-plan |
| L2 no test for Events off | Fixed: test added (no save, no switches) |

The fix commit is small (one condition moved into the subscribe answer, two tests, one doc line); not re-reviewed.

## Merge evidence
TIER: 2
EVALUATOR: not run (typed merge)
CODE-REVIEW: critical=0 high=0 head=f929ee75a5c2eb708b44e49fbbe73eb6a3b4f0b0
