# H26 — shared changes (for Zeeshan's review, applied at integration)

Lane H26 (Halloween 2026 as a past event in Jubail). Everything else H26 needs is either in a file it owns
(`commons/events/events.js`, `commons/assets/strings/h26.js`, `tests/e2e/specs/h26.spec.js`, its migration and SQL
slice) or an addition inside its marked block in `tests/e2e/specs/backends.js`.

## 1. `docs/plans/ROADMAP.md`: R7 entry "Halloween 2026 as a past event in Jubail"
- **Location:** R7, the bullet starting `- **Halloween 2026 as a past event in Jubail**` (line ~858 on 2026-12-17).
- **Before:** `Today the season numbers live only in SignalPost (` `jh_stats` `, 58 hourly rows) and in`
  `zgauba.github.io/docs/halloween-2026-final.md (124 homes, 355 visitors, 4,947 map loads); Commons never read them.`
- **After:** mark the entry done: `**Done (H26, <PR>, <date>).**` and replace "Commons never read them" with
  "S2 (2026-11-03) had already seeded the event and its totals; H26 gave it the Halloween look, Arabic title and
  labels, and shows the traffic totals on the numbers screen."
- **Why:** the plan text says the totals were never in Commons; they were (live `jc_event_stats` row, `source = manual`).
- **Proof:** live query in `H26-contract.md` row 1.

## 2. `docs/architecture.md`: LAST VERIFIED line (at the live apply)
- **Location:** line 7.
- **Change:** prepend the H26 apply (migration `20261217120000`, data only: one `jc_events` row; history count = file count).
- **Why:** manifest records every live apply. Applied by whoever runs the live apply at integration.
