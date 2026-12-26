# TAP: contract (typed answers go to the household and the organizers, not to neighbours)
Status: agreed 2026-12-25 (Claude, lane TAP); intent check PASS on `5a7a350f` (rows 1–13; row 14 was added after it);
migration applied live 2026-12-25
Lane: `feat/tap-typed-answers`, migration `20261225110000`, SQL slice `s76`

Zeeshan's words this contract answers (2026-12-25):
- Asked: "Problem: the typed answer is still sent, hidden, to the phone of every member who opens the event. ... I
  recommend: stop sending it. You still see your own, and organizers still get it in their download."
- Answered: "2. Agree"
- Asked: "May I correct one line in the Privacy Policy? ... Today: 'Your home on events you sign up to, with your answers
  and your note.' Change to: 'Your home on events you sign up to, with your pick-one and yes/no answers and your note.' The
  Arabic would match. ... I recommend: yes, without asking people to agree again, because it only describes sharing less."
- Answered: "2. Yes"

Scope: one migration on JubailCommons (`qrpxfssdeeuzmsmlbtbu`) that replaces the body of `jc_event_get(uuid)`, plus
`tests/sql/s76_tap_typed_answers.test.sql`. No app file changes at first; since then row 12's Help text,
row 14's policy line and a comment in `assets/api.js`. Tier: data / PII, full rigor.

**The rule:** in `entries[]`, `payload` keeps a key only when the event's own `payload_schema` lists that key with type
`enum` ("Pick one") or `bool` ("Yes or No"). Everything else is left out: `text` ("Short answer"), a key the schema no
longer has, a key with no type or a type added later.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **A neighbour's phone never receives a typed answer.** Home A signs up with a pick-one, a yes/no and a typed answer; a member of home B opens the event: the typed text is nowhere in the whole `jc_event_get` answer, nor in the answer B gets from signing up. | `s76` TA01, TA02 | Pass: TA01, TA02, on live after the apply (3868 checks) |
| 2 | **Neighbours still get what the map and List show.** B's copy of A's entry has exactly the pick-one and yes/no answers, the note, and the same set of keys as before. | `s76` TA03, TA04, TA05 | Pass: TA03 to TA05 |
| 3 | **Your own answers stay complete.** A's `mine.payload` holds all three answers; sending that payload back saves it unchanged. | `s76` TA06, TA07 | Pass: TA06, TA07 |
| 4 | **A question the event doesn't positively mark as pick-one or yes/no is not sent.** A stored key missing from the schema, one with no type and one with an unknown type are all left out of `entries`; an entry with nothing left has `{}`, never null. | `s76` TA08, TA09 | Pass: TA08, TA09 |
| 5 | **Organizers are unchanged.** `jc_admin_entries_list` (the Sign-ups screen and the source of the download) still has the typed answer, live and closed. | `s76` TA10, TA14; `git diff origin/main -- commons/` is empty (the download is built in the page from that list) | Pass: TA10, TA14. The `commons/` diff was empty at `75417bb`; since Help was integrated, what stays unchanged is `commons/events/` and `commons/admin/events.js` (the download) |
| 6 | **Closed events and the other member screens carry no typed answer.** After closing: `entries` is null, `stats` has the pick-one and yes/no counts and no typed text, `mine` is still complete. While live, `jc_event_stats_get`, `jc_events_list`, `jc_my_history` and `jc_home_for_me` have none either. | `s76` TA11, TA12, TA13 | Pass: TA11 to TA13 |
| 7 | **The function is otherwise the same.** Same signature, return type, language, volatility, security definer, `search_path` and grants; the body differs from the live one only in the `payload` line. | `s76` TA15 + diff of the live definition against the migration, in the review | Pass: TA15; diff in the review |
| 8 | **Older cached pages keep working.** `entries[].payload` is still an object with the same key names; the page as it is on `main` (unchanged here) reads only pick-one and yes/no answers from it. | reading of every `entries` / `payload` use in `commons/events/events.js`, listed in the review; row 7's empty app diff | Pass: uses listed in the review; `commons/events/` still equals `main` |
| 9 | **The new tests catch the old behaviour.** `s76` fails on the live body, passes with the migration. | dry run of part 2 without, then with, the migration | Pass: without the migration part 2 stops at `FAIL TA01`; with it, all pass |
| 10 | **Rehearsed, nothing persisted.** Parts 1 + 2 end in `ALL_TESTS_PASSED`, total at least 3850; afterwards the live md5 of `jc_event_get` is unchanged, there is no history row `20261225110000` and no test community. | counts and queries in the review | Pass: 1869 + 1997 = 3866; live unchanged after the runs |
| 11 | **The rollback works.** Inside a rolled-back transaction: migration, then the rollback from its header; the md5 of `jc_event_get` is the live one again. | md5s in the review | Pass: `8c99c989…` again, same grants |
| 12 | **Help pages.** Help says who sees which answers, EN + AR. Exact text in `docs/plans/TAP-shared-changes.md`, because another lane has `commons/help/*` open. | the Help files after that text is applied at integration | Pass: H1 to H4 in Help, EN + AR; `hcr-rows.js` entries HCR-01 and HCR-22 |
| 13 | Post-apply: **live.** Base md5 re-read just before the apply; applied in one transaction with its history row; live md5 equals the rehearsed one; the suite passes with no migration argument; no new advisor warning. | main session, recorded in the review | Pass: base md5 `8c99c989…` just before, `4989ea28…` after, as rehearsed; one transaction with its history row; 1869 + 1999 = 3868 checks on live with no migration argument; same advisor categories as before |
| 14 | **The Privacy Policy says it, and nobody is asked to agree again.** Section 5, "Members of your community", reads "Your home on events you sign up to, with your pick-one and yes/no answers and your note." The Arabic matches and names the two kinds of question as the event editor does; `docs/legal/privacy-policy-draft.md` has the same English line. The page is dated 25 December 2026, still Version 1.1. The consent version stays `2026-12-23`. | `leg-pages.spec.js` "privacy section 5" (EN, AR, draft) and its date checks; `cns-consent.spec.js` unchanged and passing (it expects `2026-12-23`); `git diff origin/main -- commons/assets/api.js supabase/` shows only the TAP migration | Pass: `leg-pages` and `cns-consent` specs, Chromium + WebKit. The `api.js` / `supabase/` diff was only the TAP migration at `d2eac99`; since then a comment in `api.js` changed too, `JC_CNS_VERSION` did not |

Added 2026-12-25: row 14, from Zeeshan's second answer above. It is the only app change: for rows 5, 7 and 8, "no app file
change" now means `git diff origin/main -- commons/` lists `commons/legal/content-privacy.js` and nothing else.
Re-agreed 2026-12-25 (self): #5, #7, #8, #14: row 12's Help text and a comment in `assets/api.js` are now in this branch, so "the `commons/` diff is
empty" can't hold. What those rows need is that the code reading the answers did not change: `git diff origin/main -- commons/events
commons/admin` is empty, `git diff origin/main -- commons/assets/api.js` shows only comment lines (`JC_CNS_VERSION` stays `2026-12-23`), and
`git diff origin/main -- supabase/` shows only the TAP migration. The Checks are unchanged.
Re-agreed 2026-12-25 (self): #12: H1 and H2 were fitted to HCR's newer sentences, which already named who can open the event; the exact
final text, EN and AR, is in `docs/plans/TAP-shared-changes.md`, "H1 and H2 as applied". Who sees which answers is the same.

Decided (Claude): **allow-list, not "drop text".** The same `enum` / `bool` list `jc_event_snapshot` already uses for the
numbers of a closed event. A new question type is then private until someone decides otherwise.
Decided (Claude): **the filter applies to every row of `entries`, your own included.** The page reads your own answers from
`mine`; one rule without an exception is easier to keep right.
Decided (Claude): **the filter is on the server only.** `answers()` in `events.js` still skips typed answers, which is
harmless and covers a page talking to an older database.
Decided (Claude): **the note stays as it is**, visible to the community. The form says "everyone signed
up", which is too narrow; that wording is corrected in the help-text change (HCR-01), not here.
Decided (Claude): **no new e2e test for the migration**: the stubbed browser tests can't see what the database sends.
Decided (Claude): **the policy's date moves, its consent version doesn't.** `RCN-contract.md`: a wording fix changes "Last
updated" but gets no `jc_legal_versions` row. Nothing in the app compares the printed date with `JC_CNS_VERSION`.
