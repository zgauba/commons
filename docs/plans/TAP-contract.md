# TAP: contract (typed answers go to the household and the organizers, not to neighbours)
Status: drafted 2026-12-25 (Claude, lane TAP); no intent check run yet
Lane: `feat/tap-typed-answers`, migration `20261225110000`, SQL slice `s76`

Zeeshan's words this contract answers (2026-12-25):
- Asked: "Problem: the typed answer is still sent, hidden, to the phone of every member who opens the event. ... I
  recommend: stop sending it. You still see your own, and organizers still get it in their download."
- Answered: "2. Agree"

Scope: one migration on JubailCommons (`qrpxfssdeeuzmsmlbtbu`) that replaces the body of `jc_event_get(uuid)`, plus
`tests/sql/s76_tap_typed_answers.test.sql`. No app file changes. Tier: data / PII, full rigor.

**The rule:** in `entries[]`, `payload` keeps a key only when the event's own `payload_schema` lists that key with type
`enum` ("Pick one") or `bool` ("Yes or No"). Everything else is left out: `text` ("Short answer"), a key the schema no
longer has, a key with no type or a type added later.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **A neighbour's phone never receives a typed answer.** Home A signs up with a pick-one, a yes/no and a typed answer; a member of home B opens the event: the typed text is nowhere in the whole `jc_event_get` answer, nor in the answer B gets from signing up. | `s76` TA01, TA02 | |
| 2 | **Neighbours still get what the map and List show.** B's copy of A's entry has exactly the pick-one and yes/no answers, the note, and the same set of keys as before. | `s76` TA03, TA04, TA05 | |
| 3 | **Your own answers stay complete.** A's `mine.payload` holds all three answers; sending that payload back saves it unchanged. | `s76` TA06, TA07 | |
| 4 | **A question the event doesn't positively mark as pick-one or yes/no is not sent.** A stored key missing from the schema, one with no type and one with an unknown type are all left out of `entries`; an entry with nothing left has `{}`, never null. | `s76` TA08, TA09 | |
| 5 | **Organizers are unchanged.** `jc_admin_entries_list` (the Sign-ups screen and the source of the download) still has the typed answer, live and closed. | `s76` TA10, TA14; `git diff origin/main -- commons/` is empty (the download is built in the page from that list) | |
| 6 | **Closed events and the other member screens carry no typed answer.** After closing: `entries` is null, `stats` has the pick-one and yes/no counts and no typed text, `mine` is still complete. While live, `jc_event_stats_get`, `jc_events_list`, `jc_my_history` and `jc_home_for_me` have none either. | `s76` TA11, TA12, TA13 | |
| 7 | **The function is otherwise the same.** Same signature, return type, language, volatility, security definer, `search_path` and grants; the body differs from the live one only in the `payload` line. | `s76` TA15 + diff of the live definition against the migration, in the review | |
| 8 | **Older cached pages keep working.** `entries[].payload` is still an object with the same key names; the page as it is on `main` (unchanged here) reads only pick-one and yes/no answers from it. | reading of every `entries` / `payload` use in `commons/events/events.js`, listed in the review; row 7's empty app diff | |
| 9 | **The new tests catch the old behaviour.** `s76` fails on the live body, passes with the migration. | dry run of part 2 without, then with, the migration | |
| 10 | **Rehearsed, nothing persisted.** Parts 1 + 2 end in `ALL_TESTS_PASSED`, total at least 3850; afterwards the live md5 of `jc_event_get` is unchanged, there is no history row `20261225110000` and no test community. | counts and queries in the review | |
| 11 | **The rollback works.** Inside a rolled-back transaction: migration, then the rollback from its header; the md5 of `jc_event_get` is the live one again. | md5s in the review | |
| 12 | **Help pages.** Help says who sees which answers, EN + AR. Exact text in `docs/plans/TAP-shared-changes.md`, because another lane has `commons/help/*` open. | the Help files after that text is applied at integration | |
| 13 | Post-apply: **live.** Base md5 re-read just before the apply; applied in one transaction with its history row; live md5 equals the rehearsed one; the suite passes with no migration argument; no new advisor warning. | main session, recorded in the review | |

Decided (Claude): **allow-list, not "drop text".** The same `enum` / `bool` list `jc_event_snapshot` already uses for the
numbers of a closed event. A new question type is then private until someone decides otherwise.
Decided (Claude): **the filter applies to every row of `entries`, your own included.** The page reads your own answers from
`mine`; one rule without an exception is easier to keep right.
Decided (Claude): **the filter is on the server only.** `answers()` in `events.js` still skips typed answers, which is
harmless and covers a page talking to an older database.
Decided (Claude): **the note stays as it is**, visible to the community, as the form says.
Decided (Claude): **no new e2e test**: no app file changes, and the stubbed browser tests can't see what the database sends.

Out of scope, reported to the main session: the copy of a sign-up's answers in `jc_state_log` (see the review).
