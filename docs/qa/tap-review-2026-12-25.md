# TAP: what was run, 2026-12-25
Lane `feat/tap-typed-answers`; contract `docs/plans/TAP-contract.md`. Written by the builder. **No independent database or
security review has been run yet**; `/db-rehearse` step 4 needs both before the apply. Nothing was applied live.

## Change
`supabase/commons/migrations/20261225110000_tap_typed_answers_private.sql` replaces the body of `jc_event_get(uuid)`.
In `entries[]`, `payload` keeps only keys whose question the event lists as `enum` or `bool`. The body was taken from the
live definition; a diff against it shows only the `payload` / `note` line replaced by the filter and two comment lines.

## Rehearsal (JubailCommons, each run one transaction that always rolls back)
| Run | Result |
|---|---|
| Part 2, no migration (live body) | `FAIL TA01 a neighbour receives the typed answer`: the new test catches the old behaviour |
| Part 1, with the migration | `ALL_TESTS_PASSED (1869 checks)` |
| Part 2, with the migration | `ALL_TESTS_PASSED (1997 checks)` |
| Total | **3866**; before 3850; `s76` adds 16 |
| Migration, then the header's rollback | md5 `4989ea28a1bc995ce5d982217f3ced70`, then `8c99c989f22389f17136e6b757833305` (the live one) with the same grants |

The old-body run stops at its first failure, TA01, so the later checks were not each seen to fail on the old body.

After the runs, read from live: `jc_event_get` md5 `8c99c989f22389f17136e6b757833305` (unchanged), grants unchanged, history
rows for `20261225110000`: 0, test communities: 0, `@s76.test` users: 0, test schema: absent.

## What the page needs from `entries` (`commons/events/events.js`, unchanged)
| Use | Reads | Still sent |
|---|---|---|
| Pin ring and icon (`pinField`, `ringClass`, `pinIcon`, `glyphHtml`) | the answer to a question of type `enum` only | yes |
| Popup and List (`answers()`) | every answer except type `text` | yes |
| Note, state, supply, reports, position, house label | their own keys | yes, unchanged |
| My Sign-Up and the form (`renderForm`) | `mine.payload` | complete, unchanged |

An older cached page runs the same reads: `payload` is still an object, and a missing key already means "not answered".

## Other functions that touch sign-ups (all 33 live definitions that mention answers, sign-ups or event stats)
- Return `jc_event_get`, so are covered: `jc_event_signup`, `jc_entry_live_set`, `jc_entry_withdraw`,
  `jc_entry_reports_clear`, `jc_entry_supply_clear`.
- `jc_event_snapshot` (live numbers and the stats of a closed event) counts `enum` / `bool` answers only.
- `jc_events_list`, `jc_my_history`, `jc_home_for_me` and the notification functions return no answers.
- `jc_admin_entries_list` returns everything, behind the event-organizer check: intended, unchanged.
- The tables have row security on and no grant to signed-in or anonymous users; nothing is published to Realtime.
- No other function sends a typed answer to a neighbour.

Live counts (no content read): 9 events, none has a "Short answer" question; no live entry holds a typed or unknown answer.

## Local checks
`.claude/verify.sh`: green (repo-rules, design-guard, port test). No browser spec was run: no app file changed.
