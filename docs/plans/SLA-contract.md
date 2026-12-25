# SLA: contract (the activity log says that a home signed up, never what it answered)
Status: drafted 2026-12-25 (Claude, lane SLA); no intent check run yet
Lane: `feat/sla-log-answers`, migration `20261225120000`, SQL slice `s77`

Zeeshan's words this contract answers (2026-12-25):
- Asked: "Should I clear the second copy of people's sign-up answers? ... I recommend: yes. Stop saving answers there and
  blank those six."
- Answered: "1. Agree but should we delete after event is done?"
- Told that the log copy goes away completely, and that the main copy (what the household and the organizers see) is cleared 30 days
  after an event closes, with the recommendation to keep the 30 days.
- Answered: "Agree -- I just want to make sure we are not getting rid of data too soon when it could be needed"

Scope: one migration on JubailCommons (`qrpxfssdeeuzmsmlbtbu`) that replaces the body of `jc_event_signup(uuid, jsonb)` and
blanks the old copies in `jc_state_log`, plus `tests/sql/s77_sla_log_answers.test.sql`. No app file changes. Tier: data /
PII, full rigor. **Stays as it is:** the main copy in `jc_event_entries` is kept until 30 days after the event closes, as Zeeshan
agreed, so the organizers' list and download still have every answer.

**The rule:** a `signup` row in `jc_state_log` has the value `"in"` and nothing else. Who, when, which event and which
sign-up stay in their own columns.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Signing up leaves no answer in the log.** After a sign-up with a pick-one, a yes/no, a typed answer and a note, none of them is in any log row; the same after changing the answers, and after withdrawing and signing up again. | `s77` SL01, SL03, SL04 | Pass |
| 2 | **The log still says that it happened.** Each of those sign-ups adds one `signup` row with the community, event, sign-up, account and time, value `"in"`. | `s77` SL02, SL03, SL04 | Pass |
| 3 | **The old copies are blanked, nothing else is touched.** Old `signup` rows get `"in"` and keep every other column; rows of every other field are identical before and after; no row is added or deleted; a second run changes nothing. | `s77` SL05, SL06, SL07 for the statement; a rolled-back run of the migration file itself over the live rows, compared by count and md5 (no content read) | Pass |
| 4 | **The main copy is unchanged, for real sign-ups too.** The household's own answers and note, and the organizers' list, are complete after sign-up, change and re-join. The live sign-ups in `jc_event_entries` are identical before and after the migration, in the rehearsal and at the live apply. | `s77` SL08, SL09; count and md5 of whole `jc_event_entries` rows before and after (no content read), in the review | Pass |
| 5 | **Everything that reads the log still works.** App Health's 24-hour counts still count sign-ups; the 12-month clean-up still deletes old rows and keeps newer ones; `jc_health` answers; deleting an account still keeps the row without the account. | `s77` SL10, SL11, SL12, SL13; every live reader listed in the review | Pass |
| 6 | **The function is otherwise the same.** Same signature, return type, language, volatility, security definer, `search_path` and grants; the body differs from the live one only in the log line and its comment. | `s77` SL14 + diff of the live definition against the migration, in the review | Pass |
| 7 | **No other log holds sign-up answers or notes.** Every live function that writes to a log is read; the same leak is fixed here, other typed text is listed for Zeeshan. | list in the review | Pass |
| 8 | **The new tests catch the old behaviour.** `s77` fails on the live body, passes with the migration. | dry run of part 2 without, then with, the migration | Pass |
| 9 | **Rehearsed, nothing persisted.** Parts 1 + 2 end in `ALL_TESTS_PASSED`, total at least 3864 (3850 on `main` + 14; 3882 once TAP's 18 are in); afterwards the live md5 of `jc_event_signup` and the count of rows still to blank are unchanged, there is no history row `20261225120000` and no test community. | counts and queries in the review | Pass |
| 10 | **The rollback works as far as it can.** Inside a rolled-back transaction: migration, then the rollback from its header; the md5 of `jc_event_signup` is the live one again. Blanked answers can't be restored, and the header says so. | md5s in the review | Pass |
| 11 | **Help pages and Privacy Policy: no change needed.** Help never mentions this log. The Policy already says answers are cleared 30 days after an event closes and calls the log "a record of status changes"; this change makes both true. | texts quoted in the review | Pass |
| 12 | Post-apply: **live.** Base md5 re-read just before the apply; applied in one transaction with its history row; live md5 equals the rehearsed one; no `signup` row has a value other than `"in"`, counted again a few minutes later; the suite passes with no migration argument; no new advisor warning. | main session, recorded in the review | Pass |
| 13 | **Answers aren't lost early.** They are still kept until 30 days after an event closes: complete at 29 days and while the event is live, cleared at 31. | `s64_ret_retention` RT01, RT03, RT04, in the same suite run; `git diff origin/main` touches no clean-up function | Pass |
| 14 | **The organizers' download still has every answer.** The file is built in `downloadCsv` (`commons/admin/events.js`) from the same list row 4 checks, and that file doesn't change. | `admin-signups.spec.js`, the download test, green on GitHub; SL09 for the list; `git diff origin/main -- commons/` is empty | Pass |

Decided (Claude): **the value is `"in"`, not empty.** It is the sign-up's status, the pair of the `"withdrawn"` that leaving
already writes, and what the retention tests have always used for a `signup` row. An empty value would read as a fault.
Decided (Claude): **all `signup` rows are blanked, not only those of closed events.** Zeeshan agreed the second copy should
not exist, so it doesn't wait for an event to end.
Decided (Claude): **the old rows are changed, not deleted.** App Health counts them and they are the history of the event.
Decided (Claude): **no new e2e test**: no app file changes, and the page only ever receives the count.
